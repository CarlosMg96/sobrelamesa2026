import React, { useEffect, useState } from 'react';
import { getProductHistoryService } from '../services/products.service';
import { formatDateTimeES, STOCK_MOVEMENT_LABELS } from '../utils/productHelpers';

export default function ProductHistoryModal({ isOpen, onClose, product }) {
    const [loading, setLoading] = useState(false);
    const [activeTab, setActiveTab] = useState('historial');
    const [historial, setHistorial] = useState([]);
    const [logs, setLogs] = useState([]);
    const [stockDisponible, setStockDisponible] = useState(0);

    useEffect(() => {
        if (!isOpen || !product?.id) return;
        let cancelled = false;
        const loadHistory = async () => {
            setLoading(true);
            setActiveTab('historial');
            try {
                const res = await getProductHistoryService(product.id);
                if (!cancelled && res?.data) {
                    setHistorial(res.data.historial || []);
                    setLogs(res.data.logs || []);
                    setStockDisponible(res.data.stock_disponible ?? product.stock ?? 0);
                }
            } catch (err) {
                console.error('Error cargando historial:', err);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        loadHistory();
        return () => {
            cancelled = true;
        };
    }, [isOpen, product]);

    if (!isOpen || !product) return null;

    return (
        <div className="slm-modal-backdrop" onClick={onClose}>
            <div className="slm-modal-box slm-modal-xl" onClick={(e) => e.stopPropagation()}>
                <div className="slm-modal-header">
                    <div className="d-flex align-items-center gap-3">
                        <div
                            className="rounded-circle bg-primary bg-opacity-10 text-primary d-flex align-items-center justify-content-center"
                            style={{ width: 40, height: 40 }}
                        >
                            <i className="bi bi-clock-history fs-5"></i>
                        </div>
                        <div>
                            <h5 className="fw-bold mb-0">Historial de Movimientos</h5>
                            <small className="text-muted">
                                {product.clave ? `[${product.clave}] ` : ''}
                                {product.producto}
                            </small>
                        </div>
                    </div>
                    <button type="button" className="btn-close" aria-label="Cerrar" onClick={onClose}></button>
                </div>

                <div className="slm-modal-body">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                        <div className="btn-group btn-group-sm">
                            <button
                                type="button"
                                className={`btn ${activeTab === 'historial' ? 'btn-primary' : 'btn-outline-secondary'}`}
                                onClick={() => setActiveTab('historial')}
                            >
                                <i className="bi bi-arrow-left-right me-1"></i>
                                Movimientos de Stock ({historial.length})
                            </button>
                            <button
                                type="button"
                                className={`btn ${activeTab === 'logs' ? 'btn-primary' : 'btn-outline-secondary'}`}
                                onClick={() => setActiveTab('logs')}
                            >
                                <i className="bi bi-journal-text me-1"></i>
                                Auditoría ({logs.length})
                            </button>
                        </div>

                        <div className="d-flex align-items-center gap-2 px-3 py-1 rounded-pill border">
                            <span className="small text-muted">Stock Actual:</span>
                            <span className="fw-bold text-primary">{stockDisponible} uds.</span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="text-center py-5">
                            <div className="spinner-border text-primary" role="status"></div>
                            <p className="text-muted small mt-2">Consultando historial...</p>
                        </div>
                    ) : activeTab === 'historial' ? (
                        <div className="table-responsive rounded-3 border">
                            <table className="table table-hover align-middle mb-0">
                                <thead>
                                    <tr>
                                        <th className="text-center">#Mov</th>
                                        <th>Movimiento</th>
                                        <th className="text-center">Cantidad</th>
                                        <th className="text-center">Evento</th>
                                        <th>Creado por</th>
                                        <th>Fecha</th>
                                        <th className="text-center">Stock Acumulado</th>
                                        <th>Comentario</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {historial.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="text-center py-4 text-muted">
                                                No se registran movimientos de stock para este producto.
                                            </td>
                                        </tr>
                                    ) : (
                                        historial.map((h) => {
                                            const meta = STOCK_MOVEMENT_LABELS[h.tipo_nota] || {
                                                label: `Tipo ${h.tipo_nota}`,
                                                badgeClass: 'bg-secondary-subtle text-secondary',
                                            };
                                            return (
                                                <tr key={h.id}>
                                                    <td className="text-center text-muted small">#{h.id}</td>
                                                    <td>
                                                        <span className={`badge rounded-pill ${meta.badgeClass}`}>
                                                            {meta.label}
                                                        </span>
                                                    </td>
                                                    <td className="text-center fw-bold">{h.cantidad_productos}</td>
                                                    <td className="text-center">
                                                        {h.evento_id > 0 ? (
                                                            <span className="badge bg-light text-dark border">
                                                                CO-00{h.evento_id}
                                                            </span>
                                                        ) : (
                                                            <span className="text-muted small">-</span>
                                                        )}
                                                    </td>
                                                    <td className="small">{h.created_for_name || (h.created_for ? `Usuario #${h.created_for}` : '-')}</td>
                                                    <td className="small text-muted">{formatDateTimeES(h.created_at)}</td>
                                                    <td className="text-center fw-semibold">{h.stock_acumulado}</td>
                                                    <td className="small">{h.comentario_historial || '-'}</td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="table-responsive rounded-3 border">
                            <table className="table table-hover align-middle mb-0">
                                <thead>
                                    <tr>
                                        <th className="text-center">#</th>
                                        <th>Acción</th>
                                        <th>Usuario</th>
                                        <th>Fecha</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {logs.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="text-center py-4 text-muted">
                                                No hay registros de auditoría para este producto.
                                            </td>
                                        </tr>
                                    ) : (
                                        logs.map((log) => (
                                            <tr key={log.id}>
                                                <td className="text-center text-muted small">#{log.id}</td>
                                                <td>
                                                    <span className="badge bg-primary-subtle text-primary rounded-pill">
                                                        {log.accion}
                                                    </span>
                                                </td>
                                                <td className="small">{log.creado_por || '-'}</td>
                                                <td className="small text-muted">{formatDateTimeES(log.fecha_registro)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <div className="slm-modal-footer justify-content-end">
                    <button type="button" className="btn btn-outline-secondary rounded-pill px-4" onClick={onClose}>
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}
