import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getInventoryDayEventDetailService } from '../services/inventory.service';

const EVENT_STATUS_LABELS = {
    0: 'Cancelado',
    1: 'Cotizado',
    2: 'Autorizado',
    3: 'Confirmado',
    4: 'Pagado en abonos',
    5: 'Firmado',
    6: 'Finalizado',
};

const formatMoney = (n) => {
    const v = parseFloat(n) || 0;
    return '$' + v.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatIsoShort = (val) => {
    if (!val || val === '0000-00-00') return '—';
    return String(val).substring(0, 10);
};

export default function DayEventDetailModal({ eventId, onClose }) {
    const [loading, setLoading] = useState(true);
    const [detail, setDetail] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!eventId) return;
        let active = true;

        const load = async () => {
            setLoading(true);
            setError(null);
            try {
                const res = await getInventoryDayEventDetailService(eventId);
                if (!active) return;
                setDetail(res?.data || null);
            } catch (err) {
                if (!active) return;
                setError('Error al cargar el detalle del evento.');
            } finally {
                if (active) setLoading(false);
            }
        };

        load();
        return () => {
            active = false;
        };
    }, [eventId]);

    if (!eventId) return null;

    const ev = detail?.evento || null;
    const items = detail?.items || [];
    const total = items.reduce(
        (acc, it) => acc + (parseFloat(it.cantidad) || 0) * (parseFloat(it.precio_producto) || 0),
        0
    );

    const statusLabel = ev
        ? EVENT_STATUS_LABELS[parseInt(ev.estatus, 10)] || `Estatus ${ev.estatus}`
        : '';

    return (
        <div
            className="inv-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="inv-modal-dialog">
                <div className="inv-modal-header">
                    <h5 className="inv-modal-title">
                        <i className="bi bi-receipt text-primary"></i>
                        <span>
                            Evento #{eventId}
                            {ev?.cliente ? ` · ${ev.cliente}` : ''}
                        </span>
                    </h5>
                    <button
                        type="button"
                        className="inv-modal-close"
                        onClick={onClose}
                        aria-label="Cerrar"
                    >
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <div className="inv-modal-body">
                    {loading ? (
                        <div className="text-center text-muted py-4">
                            <i className="bi bi-arrow-repeat idia-spin me-2"></i>
                            Cargando…
                        </div>
                    ) : error ? (
                        <div className="text-danger py-3">{error}</div>
                    ) : !ev ? (
                        <div className="text-muted py-3">Evento no encontrado.</div>
                    ) : (
                        <>
                            <div className="row g-2 mb-3">
                                <div className="col-6 col-md-4 mb-2">
                                    <div className="idia-il">Cliente</div>
                                    <div className="idia-iv">{ev.cliente || '—'}</div>
                                </div>
                                <div className="col-6 col-md-4 mb-2">
                                    <div className="idia-il">Estatus</div>
                                    <div className="idia-iv">{statusLabel}</div>
                                </div>
                                <div className="col-6 col-md-4 mb-2">
                                    <div className="idia-il">Tipo</div>
                                    <div className="idia-iv">{ev.tipo_evento || '—'}</div>
                                </div>
                                <div className="col-6 col-md-4 mb-2">
                                    <div className="idia-il">Entrega</div>
                                    <div className="idia-iv">{formatIsoShort(ev.fecha_entrega)}</div>
                                </div>
                                <div className="col-6 col-md-4 mb-2">
                                    <div className="idia-il">Recolección</div>
                                    <div className="idia-iv">{formatIsoShort(ev.fecha_recoleccion)}</div>
                                </div>
                                <div className="col-6 col-md-4 mb-2">
                                    <div className="idia-il">Agente</div>
                                    <div className="idia-iv">{ev.agente || '—'}</div>
                                </div>
                            </div>

                            {items.length > 0 ? (
                                <>
                                    <div className="table-responsive">
                                        <table className="table table-sm align-middle mb-0 table-custom">
                                            <thead>
                                                <tr>
                                                    <th>Clave</th>
                                                    <th>Producto</th>
                                                    <th className="text-end">Cant.</th>
                                                    <th className="text-end">P. Unit.</th>
                                                    <th className="text-end">Subtotal</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {items.map((it, idx) => {
                                                    const sub =
                                                        (parseFloat(it.cantidad) || 0) *
                                                        (parseFloat(it.precio_producto) || 0);
                                                    return (
                                                        <tr key={`${it.producto_id}-${idx}`}>
                                                            <td className="text-muted">{it.clave || ''}</td>
                                                            <td>{it.nombre}</td>
                                                            <td className="text-end">
                                                                {parseInt(it.cantidad, 10) || 0}
                                                            </td>
                                                            <td className="text-end">
                                                                {formatMoney(it.precio_producto)}
                                                            </td>
                                                            <td className="text-end">{formatMoney(sub)}</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            <tfoot>
                                                <tr>
                                                    <th colSpan={4} className="text-end">
                                                        Total (informativo)
                                                    </th>
                                                    <th className="text-end">{formatMoney(total)}</th>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                    <div className="text-muted mt-2" style={{ fontSize: '0.74rem' }}>
                                        Total sin IVA/descuentos; para el importe oficial abre la cotización completa.
                                    </div>
                                </>
                            ) : (
                                <div className="text-muted py-2">Este evento no tiene productos.</div>
                            )}
                        </>
                    )}
                </div>

                <div className="inv-modal-footer">
                    {ev && (
                        <Link
                            to={`/events/edit/${ev.id}`}
                            className="btn btn-outline-primary btn-sm"
                            onClick={onClose}
                        >
                            <i className="bi bi-box-arrow-up-right me-1"></i>
                            Abrir cotización completa
                        </Link>
                    )}
                    <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}
