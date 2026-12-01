import React, { useEffect, useState } from 'react';
import {
    formatCurrencyMXN,
    formatDateShortES,
    formatDateTimeES,
    getIncomeByIdService,
    getIncomeEvidenceUrl,
    isPdfEvidence,
} from '../services/income.service';

export default function IncomeDetailModal({
    incomeId,
    canManage,
    onClose,
    onAuthorize,
    onReject,
    onEdit,
    onDelete,
    onPreviewEvidence,
}) {
    const [loading, setLoading] = useState(false);
    const [detail, setDetail] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!incomeId) return;
        let cancelled = false;

        const fetchDetail = async () => {
            setLoading(true);
            setError('');
            try {
                const res = await getIncomeByIdService(incomeId);
                if (!cancelled) {
                    setDetail(res?.data || null);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err?.response?.data?.message || 'Error al cargar el detalle del ingreso');
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchDetail();
        return () => {
            cancelled = true;
        };
    }, [incomeId]);

    if (!incomeId) return null;

    const item = detail?.income;
    const history = detail?.history || [];
    const evidenceUrl = item ? getIncomeEvidenceUrl(item) : null;
    const isPdf = item ? isPdfEvidence(item.comprobante) : false;

    return (
        <div
            className="inc-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={onClose}
        >
            <div
                className="inc-modal-dialog lg"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="inc-modal-header">
                    <h5 className="inc-modal-title">
                        <i className="bi bi-receipt text-primary"></i>
                        Detalle de Ingreso — Folio 00{incomeId}
                    </h5>
                    <button
                        type="button"
                        className="inc-modal-close"
                        onClick={onClose}
                        aria-label="Cerrar"
                    >
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <div className="inc-modal-body">
                    {loading ? (
                        <div className="text-center py-5">
                            <div className="spinner-border text-primary" role="status"></div>
                            <p className="text-muted mt-2 mb-0 small">Cargando detalle...</p>
                        </div>
                    ) : error ? (
                        <div className="alert alert-danger mb-0">{error}</div>
                    ) : !item ? (
                        <div className="text-center py-4 text-muted">Sin información disponible.</div>
                    ) : (
                        <>
                            <div className="inc-detail-grid">
                                <div className="inc-detail-box">
                                    <div className="inc-detail-box-label">Evento</div>
                                    <div className="inc-detail-box-val text-primary">
                                        #00{item.evento_id}
                                        {item.evento ? ` — ${item.evento}` : ''}
                                    </div>
                                </div>
                                <div className="inc-detail-box">
                                    <div className="inc-detail-box-label">Estatus</div>
                                    <div className="inc-detail-box-val">{item.status_label}</div>
                                </div>
                                <div className="inc-detail-box">
                                    <div className="inc-detail-box-label">Tipo de Ingreso</div>
                                    <div className="inc-detail-box-val">{item.tipo_ingreso}</div>
                                </div>
                                <div className="inc-detail-box">
                                    <div className="inc-detail-box-label">Método de Pago</div>
                                    <div className="inc-detail-box-val">{item.forma_pago_label}</div>
                                </div>
                                <div className="inc-detail-box">
                                    <div className="inc-detail-box-label">Importe Recibido</div>
                                    <div className="inc-detail-box-val">
                                        {formatCurrencyMXN(item.importe_real)}
                                    </div>
                                </div>
                                <div className="inc-detail-box">
                                    <div className="inc-detail-box-label">Saldo Ocupado</div>
                                    <div className="inc-detail-box-val">
                                        {formatCurrencyMXN(item.importe)}
                                    </div>
                                </div>
                                <div className="inc-detail-box">
                                    <div className="inc-detail-box-label">Fecha de Pago</div>
                                    <div className="inc-detail-box-val">
                                        {formatDateShortES(item.fecha)}
                                    </div>
                                </div>
                                <div className="inc-detail-box">
                                    <div className="inc-detail-box-label">No. Factura</div>
                                    <div className="inc-detail-box-val">{item.num_factura || '0'}</div>
                                </div>
                                <div className="inc-detail-box">
                                    <div className="inc-detail-box-label">Cliente / Empresa</div>
                                    <div className="inc-detail-box-val">
                                        {item.cliente || '-'}
                                        {item.empresa && (
                                            <div className="small text-muted fw-normal">
                                                {item.empresa}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="inc-detail-box">
                                    <div className="inc-detail-box-label">Table Solver</div>
                                    <div className="inc-detail-box-val">{item.agente || '-'}</div>
                                </div>
                                <div className="inc-detail-box" style={{ gridColumn: '1 / -1' }}>
                                    <div className="inc-detail-box-label">Concepto</div>
                                    <div className="inc-detail-box-val">{item.concepto || '-'}</div>
                                </div>
                            </div>

                            {evidenceUrl && (
                                <div className="mb-3">
                                    <div className="inc-detail-box-label mb-2">Comprobante</div>
                                    {isPdf ? (
                                        <a
                                            href={evidenceUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="btn btn-outline-danger btn-sm rounded-pill px-3"
                                        >
                                            <i className="bi bi-file-earmark-pdf me-1"></i>
                                            Abrir PDF ({item.comprobante})
                                        </a>
                                    ) : (
                                        <button
                                            type="button"
                                            className="btn btn-outline-primary btn-sm rounded-pill px-3"
                                            onClick={() => onPreviewEvidence?.(item)}
                                        >
                                            <i className="bi bi-image me-1"></i>
                                            Ver imagen del comprobante
                                        </button>
                                    )}
                                </div>
                            )}

                            <div>
                                <div className="inc-detail-box-label mb-2">
                                    Historial de Movimientos ({history.length})
                                </div>
                                {history.length === 0 ? (
                                    <p className="text-muted small mb-0">
                                        No hay registros de historial para este ingreso.
                                    </p>
                                ) : (
                                    <ul className="inc-history-list">
                                        {history.map((h) => (
                                            <li key={h.id} className="inc-history-item">
                                                <div>
                                                    <span className="fw-semibold">{h.accion}</span>
                                                    {h.usuario_name && (
                                                        <span className="text-muted ms-2">
                                                            por {h.usuario_name}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-muted small">
                                                    {formatDateTimeES(h.created_at)}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </>
                    )}
                </div>

                <div className="inc-modal-footer justify-content-between flex-wrap">
                    <div className="d-flex flex-wrap gap-2">
                        {canManage && item && (
                            <>
                                {item.status !== 2 && (
                                    <button
                                        type="button"
                                        className="btn btn-success rounded-pill px-3 btn-sm"
                                        onClick={() => onAuthorize?.(item)}
                                    >
                                        <i className="bi bi-check-circle me-1"></i>
                                        Autorizar
                                    </button>
                                )}
                                {item.status !== 0 && (
                                    <button
                                        type="button"
                                        className="btn btn-outline-warning rounded-pill px-3 btn-sm"
                                        onClick={() => onReject?.(item)}
                                    >
                                        <i className="bi bi-x-circle me-1"></i>
                                        Rechazar
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="btn btn-outline-primary rounded-pill px-3 btn-sm"
                                    onClick={() => onEdit?.(item)}
                                >
                                    <i className="bi bi-pencil me-1"></i>
                                    Editar
                                </button>
                                {item.status !== 2 && (
                                    <button
                                        type="button"
                                        className="btn btn-outline-danger rounded-pill px-3 btn-sm"
                                        onClick={() => onDelete?.(item)}
                                    >
                                        <i className="bi bi-trash me-1"></i>
                                        Eliminar
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                    <button
                        type="button"
                        className="btn btn-secondary rounded-pill px-4 btn-sm"
                        onClick={onClose}
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}
