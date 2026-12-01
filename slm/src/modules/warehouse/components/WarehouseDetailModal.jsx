import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import { openEventPdfById } from '../../events/utils/quotePdfTemplate';
import {
    completeWarehouseEventService,
    confirmProductsReceivedService,
    fetchSignatureBlobUrlService,
    getProductImageUrl,
    getWarehouseEventDetailService,
    passToLossNoteService,
} from '../services/warehouse.service';

export default function WarehouseDetailModal({
    eventId,
    onClose,
    onUpdated,
    onOpenSignature,
}) {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [eventData, setEventData] = useState(null);
    const [items, setItems] = useState([]);
    const [signaturePreviewUrl, setSignaturePreviewUrl] = useState(null);

    const loadDetail = useCallback(async () => {
        if (!eventId) return;
        setLoading(true);
        try {
            const res = await getWarehouseEventDetailService(eventId);
            const ev = res?.data?.event || null;
            const list = res?.data?.items || [];
            setEventData(ev);
            setItems(list);
        } catch (err) {
            console.error('Error cargando detalle del evento:', err);
            showToast('Error al cargar el detalle del evento', 'error');
        } finally {
            setLoading(false);
        }
    }, [eventId]);

    useEffect(() => {
        loadDetail();
    }, [loadDetail]);

    useEffect(() => {
        let activeUrl = null;
        if (eventData?.firmaRemision) {
            fetchSignatureBlobUrlService(eventData.firmaRemision)
                .then((url) => {
                    activeUrl = url;
                    setSignaturePreviewUrl(url);
                })
                .catch(() => {
                    setSignaturePreviewUrl(null);
                });
        } else {
            setSignaturePreviewUrl(null);
        }
        return () => {
            if (activeUrl) URL.revokeObjectURL(activeUrl);
        };
    }, [eventData?.firmaRemision]);

    const totals = useMemo(() => {
        return items.reduce(
            (acc, it) => {
                const qty = Number(it.cantidad) || 0;
                const rec = Number(it.cantidadRecibida) || 0;
                acc.solicitada += qty;
                acc.recibida += rec;
                acc.faltante += Math.max(0, qty - rec);
                return acc;
            },
            { solicitada: 0, recibida: 0, faltante: 0 }
        );
    }, [items]);

    const handleQtyChange = (index, rawValue) => {
        const parsed = parseInt(rawValue, 10);
        setItems((prev) =>
            prev.map((item, idx) => {
                if (idx !== index) return item;
                if (Number.isNaN(parsed) || parsed < 0) {
                    return { ...item, cantidadRecibida: 0, faltante: item.cantidad };
                }
                if (parsed > item.cantidad) {
                    showToast('No puede ser mayor a la cantidad solicitada', 'warning');
                    return { ...item, cantidadRecibida: item.cantidad, faltante: 0 };
                }
                return {
                    ...item,
                    cantidadRecibida: parsed,
                    faltante: Math.max(0, item.cantidad - parsed),
                };
            })
        );
    };

    const handleFillAllReceived = () => {
        setItems((prev) =>
            prev.map((it) => ({
                ...it,
                cantidadRecibida: it.cantidad,
                faltante: 0,
            }))
        );
    };

    const handleConfirmReceived = async () => {
        if (!eventId || !items.length) return;
        const confirmRes = await showConfirm({
            title: totals.faltante > 0 ? 'Confirmar con Nota de Pérdida' : 'Confirmar Recepción Completa',
            text:
                totals.faltante > 0
                    ? `Hay ${totals.faltante} pieza(s) faltante(s). Se descontarán del stock y el evento quedará con Nota de Pérdida.`
                    : 'Todos los productos fueron devueltos completos. El evento pasará a Recibido.',
            confirmButtonText: 'Sí, confirmar recepción',
        });
        if (!confirmRes.isConfirmed) return;

        setSaving(true);
        try {
            const payload = items.map((it) => ({
                detalleId: it.detalleId,
                productoId: it.productoId,
                rowPosition: it.rowPosition,
                cantidadRecibida: Number(it.cantidadRecibida) || 0,
                notaDescuento: Number(it.notaDescuento) || 0,
            }));
            const res = await confirmProductsReceivedService(eventId, payload);
            showToast(res?.message || 'Información registrada con éxito', 'success');
            if (onUpdated) onUpdated();
            onClose();
        } catch (err) {
            console.error('Error confirmando recepción:', err);
            showToast('Error al confirmar la recepción de productos', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleCompleteAll = async () => {
        const confirmRes = await showConfirm({
            title: 'Completar devolución al 100%',
            text: `Se marcarán todos los productos del evento #${eventData?.folio || eventId} como recibidos completos.`,
            confirmButtonText: 'Completar evento',
        });
        if (!confirmRes.isConfirmed) return;

        setSaving(true);
        try {
            await completeWarehouseEventService(eventId);
            showToast('Evento recibido con éxito', 'success');
            if (onUpdated) onUpdated();
            onClose();
        } catch (err) {
            console.error('Error completando evento:', err);
            showToast('Error al completar el evento', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handlePassToLossNote = async () => {
        const confirmRes = await showConfirm({
            title: 'Pasar a Nota de Pérdida',
            text: `¿Deseas marcar el evento #${eventData?.folio || eventId} con Nota de Pérdida?`,
            confirmButtonText: 'Sí, marcar nota de pérdida',
        });
        if (!confirmRes.isConfirmed) return;

        setSaving(true);
        try {
            await passToLossNoteService(eventId);
            showToast('Evento pasado con nota de pérdida', 'success');
            if (onUpdated) onUpdated();
            onClose();
        } catch (err) {
            console.error('Error pasando a nota de pérdida:', err);
            showToast('Error al marcar nota de pérdida', 'error');
        } finally {
            setSaving(false);
        }
    };

    if (!eventId) return null;

    return (
        <div className="wh-modal-backdrop" onClick={onClose}>
            <div className="wh-modal" onClick={(e) => e.stopPropagation()}>
                <div className="wh-modal-header">
                    <h4 className="wh-modal-title">
                        <i className="bi bi-box-seam text-primary" />
                        Checklist de Almacén · Evento #{eventData?.folio || eventId}
                    </h4>
                    <button type="button" className="wh-modal-close" onClick={onClose} aria-label="Cerrar">
                        <i className="bi bi-x-lg" />
                    </button>
                </div>

                <div className="wh-modal-body">
                    {loading ? (
                        <div className="wh-loading">
                            <i className="bi bi-arrow-repeat" /> Cargando productos del evento...
                        </div>
                    ) : !eventData ? (
                        <div className="wh-loading">No se encontró información del evento.</div>
                    ) : (
                        <>
                            <div className="wh-detail-grid">
                                <div className="wh-detail-field">
                                    <label>Cliente / Empresa</label>
                                    <span>
                                        {eventData.empresa && eventData.empresa !== 'PARTICULAR'
                                            ? `${eventData.empresa} · ${eventData.cliente}`
                                            : eventData.cliente}
                                    </span>
                                </div>
                                <div className="wh-detail-field">
                                    <label>Evento / Agente</label>
                                    <span>{eventData.evento} · {eventData.agente}</span>
                                </div>
                                <div className="wh-detail-field">
                                    <label>Entrega</label>
                                    <span>
                                        {eventData.fechaEntrega || 'Sin fecha'}{' '}
                                        {eventData.horaEntrega ? eventData.horaEntrega.slice(0, 5) : ''}
                                    </span>
                                </div>
                                <div className="wh-detail-field">
                                    <label>Recolección</label>
                                    <span>
                                        {eventData.fechaRecoleccion || 'Sin fecha'}{' '}
                                        {eventData.horaRecoleccion ? eventData.horaRecoleccion.slice(0, 5) : ''}
                                    </span>
                                </div>
                                <div className="wh-detail-field" style={{ gridColumn: '1 / -1' }}>
                                    <label>Domicilio de entrega</label>
                                    <span>{eventData.domicilioEntrega || 'No especificado'}</span>
                                </div>
                            </div>

                            <div
                                style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '0.5rem',
                                    marginBottom: '0.75rem',
                                }}
                            >
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                                    <button
                                        type="button"
                                        className="wh-btn"
                                        onClick={() => openEventPdfById(eventData.id, 'logistica')}
                                    >
                                        <i className="bi bi-truck" /> PDF Logística
                                    </button>
                                    <button
                                        type="button"
                                        className="wh-btn"
                                        onClick={() => openEventPdfById(eventData.id, 'remision')}
                                    >
                                        <i className="bi bi-file-earmark-pdf" /> PDF Remisión
                                    </button>
                                    {onOpenSignature && (
                                        <button
                                            type="button"
                                            className="wh-btn"
                                            onClick={() => onOpenSignature(eventData)}
                                        >
                                            <i className="bi bi-pen" />{' '}
                                            {eventData.firmaRemision ? 'Actualizar Firma' : 'Firmar Remisión'}
                                        </button>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    className="wh-btn"
                                    onClick={handleFillAllReceived}
                                    disabled={!items.length}
                                >
                                    <i className="bi bi-check2-all" /> Marcar todo recibido
                                </button>
                            </div>

                            {signaturePreviewUrl && (
                                <div style={{ marginBottom: '0.85rem' }}>
                                    <div style={{ fontSize: '0.75rem', fontWeight: 700, marginBottom: '0.3rem', color: 'var(--slm-text-subtitle)' }}>
                                        FIRMA DE REMISIÓN REGISTRADA ({eventData.statusFirmas || 'Firmada'})
                                    </div>
                                    <img
                                        src={signaturePreviewUrl}
                                        alt="Firma de remisión"
                                        className="wh-sig-preview"
                                    />
                                </div>
                            )}

                            <div className="wh-table-wrap">
                                <table className="wh-table">
                                    <thead>
                                        <tr>
                                            <th>Imagen</th>
                                            <th>Clave</th>
                                            <th>Producto</th>
                                            <th>Solicitado</th>
                                            <th>Recibido</th>
                                            <th>Faltante</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {items.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} style={{ textAlign: 'center', padding: '1.5rem' }}>
                                                    Este evento no tiene productos registrados.
                                                </td>
                                            </tr>
                                        ) : (
                                            items.map((item, idx) => (
                                                <tr key={item.detalleId || `${item.productoId}-${idx}`}>
                                                    <td>
                                                        <img
                                                            src={getProductImageUrl(item.imagen)}
                                                            alt={item.producto}
                                                            className="wh-prod-thumb"
                                                            onError={(e) => {
                                                                e.currentTarget.src = getProductImageUrl('default.png');
                                                            }}
                                                        />
                                                    </td>
                                                    <td>
                                                        <strong>{item.clave || '—'}</strong>
                                                    </td>
                                                    <td>{item.producto}</td>
                                                    <td>
                                                        <span className="wh-badge confirmado">{item.cantidad}</span>
                                                    </td>
                                                    <td>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                                            <input
                                                                type="number"
                                                                min={0}
                                                                max={item.cantidad}
                                                                className="wh-input wh-qty-input"
                                                                value={item.cantidadRecibida}
                                                                onChange={(e) => handleQtyChange(idx, e.target.value)}
                                                            />
                                                            <button
                                                                type="button"
                                                                className="wh-icon-btn"
                                                                title="Igualar a solicitado"
                                                                onClick={() => handleQtyChange(idx, item.cantidad)}
                                                            >
                                                                <i className="bi bi-check" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span
                                                            className={`wh-badge ${
                                                                item.faltante > 0 ? 'transito' : 'recibido'
                                                            }`}
                                                        >
                                                            {item.faltante}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>

                <div className="wh-modal-footer">
                    <div style={{ fontSize: '0.82rem', color: 'var(--slm-text-subtitle)' }}>
                        Solicitado: <strong>{totals.solicitada}</strong> · Recibido:{' '}
                        <strong>{totals.recibida}</strong> · Faltante:{' '}
                        <strong style={{ color: totals.faltante > 0 ? '#ef4444' : '#16a34a' }}>
                            {totals.faltante}
                        </strong>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                        <button type="button" className="wh-btn" onClick={onClose} disabled={saving}>
                            Cerrar
                        </button>
                        <button
                            type="button"
                            className="wh-btn wh-btn-warning"
                            onClick={handlePassToLossNote}
                            disabled={saving || loading}
                        >
                            <i className="bi bi-exclamation-triangle" /> Nota de Pérdida
                        </button>
                        <button
                            type="button"
                            className="wh-btn wh-btn-success"
                            onClick={handleCompleteAll}
                            disabled={saving || loading}
                        >
                            <i className="bi bi-check-circle" /> Completar 100%
                        </button>
                        <button
                            type="button"
                            className="wh-btn wh-btn-primary"
                            onClick={handleConfirmReceived}
                            disabled={saving || loading || !items.length}
                        >
                            <i className="bi bi-save" /> {saving ? 'Guardando...' : 'Confirmar Recepción'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
