import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProductEventsService } from '../services/inventory.service';

const formatDateShort = (dateStr) => {
    if (!dateStr || dateStr === '0000-00-00') return '—';
    return String(dateStr).substring(0, 10);
};

export default function ProductEventsModal({
    product,
    startDate,
    endDate,
    mode,
    onClose,
    onOpenLossNote,
}) {
    const [loading, setLoading] = useState(true);
    const [events, setEvents] = useState([]);
    const [totalPerdidas, setTotalPerdidas] = useState(0);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!product) return;
        let active = true;

        const load = async () => {
            setLoading(true);
            setError(null);
            try {
                const res = await getProductEventsService({
                    productoId: product.id,
                    startDate: mode === 'range' ? startDate : undefined,
                    endDate: mode === 'range' ? endDate : undefined,
                });
                if (!active) return;
                const payload = res?.data || {};
                setEvents(payload.events || []);
                setTotalPerdidas(payload.total_perdidas || 0);
            } catch (err) {
                if (!active) return;
                setError('No se pudieron cargar los eventos del producto.');
            } finally {
                if (active) setLoading(false);
            }
        };

        load();
        return () => {
            active = false;
        };
    }, [product, startDate, endDate, mode]);

    if (!product) return null;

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
                        <i className="bi bi-calendar-event text-primary"></i>
                        <span>{product.name}</span>
                        {mode === 'range' && startDate && endDate && (
                            <span className="badge bg-secondary ms-2 fw-normal" style={{ fontSize: '0.72rem' }}>
                                {startDate} a {endDate}
                            </span>
                        )}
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
                        <div className="text-center py-4 text-muted">
                            <span className="spinner-border spinner-border-sm me-2"></span>
                            Cargando eventos…
                        </div>
                    ) : error ? (
                        <div className="alert alert-danger mb-0">{error}</div>
                    ) : events.length === 0 ? (
                        <div className="text-center py-4">
                            <i className="bi bi-inbox fs-2 text-muted d-block mb-2"></i>
                            <strong className="text-danger">
                                {mode === 'range'
                                    ? 'El producto no está en uso en un evento confirmado en este rango.'
                                    : 'El producto no está en uso.'}
                            </strong>
                        </div>
                    ) : (
                        <div className="table-responsive">
                            <table className="table table-sm table-hover align-middle mb-0 table-custom">
                                <thead>
                                    <tr>
                                        <th className="text-center">#</th>
                                        <th className="text-center">#Evento</th>
                                        <th>Cliente</th>
                                        <th className="text-center">Stock Total</th>
                                        <th className="text-center">Cantidad</th>
                                        <th className="text-center">Cant. Recibida</th>
                                        <th className="text-center">Fecha Entrega</th>
                                        <th className="text-center">Fecha Recolección</th>
                                        <th className="text-center">Nota Pérdida</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {events.map((ev, idx) => (
                                        <tr key={`${ev.id_evento}-${idx}`}>
                                            <td className="text-center text-muted">{idx + 1}</td>
                                            <td className="text-center">
                                                <Link
                                                    to={`/events/edit/${ev.id_evento}`}
                                                    className="fw-bold text-decoration-none"
                                                >
                                                    #{ev.id_evento}
                                                </Link>
                                            </td>
                                            <td>
                                                <div className="fw-semibold">{ev.full_name}</div>
                                                {ev.empresa && (
                                                    <small className="text-muted">{ev.empresa}</small>
                                                )}
                                            </td>
                                            <td className="text-center">{product.stock}</td>
                                            <td className="text-center fw-semibold">{ev.cantidad}</td>
                                            <td className="text-center">
                                                {ev.cantidad_recibida}
                                                {ev.perdida > 0 && (
                                                    <span className="badge bg-danger ms-1" title="Piezas perdidas">
                                                        -{ev.perdida}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="text-center">{formatDateShort(ev.fecha_entrega)}</td>
                                            <td className="text-center">{formatDateShort(ev.fecha_recoleccion)}</td>
                                            <td className="text-center">
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-warning btn-sm py-0 px-2"
                                                    title="Ver productos / nota de pérdida de este evento"
                                                    onClick={() => onOpenLossNote && onOpenLossNote(ev.id_evento)}
                                                >
                                                    <i className="bi bi-file-earmark-text"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr>
                                        <td colSpan={4}></td>
                                        <td colSpan={2} className="text-center fw-bold">
                                            Pérdidas:{' '}
                                            <span className={totalPerdidas > 0 ? 'text-danger' : 'text-success'}>
                                                {totalPerdidas}
                                            </span>
                                        </td>
                                        <td colSpan={3}></td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    )}
                </div>

                <div className="inv-modal-footer">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}
