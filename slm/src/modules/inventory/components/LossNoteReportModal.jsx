import React, { useCallback, useEffect, useState } from 'react';
import {
    getLossNoteProductsService,
    getLossNoteReportService,
    getProductImageUrl,
} from '../services/inventory.service';

const formatMoney = (val) => {
    const n = Number(val) || 0;
    return `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function LossNoteReportModal({ initialEventId, onClose }) {
    const [eventIdInput, setEventIdInput] = useState(initialEventId ? String(initialEventId) : '');
    const [activeEventId, setActiveEventId] = useState(initialEventId ? Number(initialEventId) : null);
    const [reportType, setReportType] = useState('report'); // 'report' (todos) | 'added' (agregado_en='n')
    const [loading, setLoading] = useState(false);
    const [products, setProducts] = useState([]);
    const [error, setError] = useState(null);

    const fetchLossNote = useCallback(async (evId, type) => {
        if (!evId || evId <= 0) return;
        setLoading(true);
        setError(null);
        try {
            const res =
                type === 'added'
                    ? await getLossNoteProductsService(evId)
                    : await getLossNoteReportService(evId);
            setProducts(res?.data?.products || []);
        } catch (err) {
            setError('Error al consultar productos de nota de pérdida.');
            setProducts([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (activeEventId && activeEventId > 0) {
            fetchLossNote(activeEventId, reportType);
        }
    }, [activeEventId, reportType, fetchLossNote]);

    const handleSearch = (e) => {
        e.preventDefault();
        const parsed = parseInt(eventIdInput, 10);
        if (!parsed || parsed <= 0) {
            setError('Ingresa un ID de evento válido.');
            return;
        }
        setActiveEventId(parsed);
    };

    const totalMissing = products.reduce((acc, p) => acc + (Number(p.perdida) || 0), 0);
    const totalReplacementCost = products.reduce(
        (acc, p) => acc + (Number(p.perdida) || 0) * (Number(p.precio_reposicion) || 0),
        0
    );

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
                        <i className="bi bi-file-earmark-medical text-warning"></i>
                        <span>Reporte de Productos en Nota de Pérdida</span>
                        {activeEventId && (
                            <span className="badge bg-primary ms-1">Evento #{activeEventId}</span>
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
                    <form onSubmit={handleSearch} className="d-flex flex-wrap gap-2 align-items-center mb-3">
                        <div className="input-group input-group-sm" style={{ maxWidth: 230 }}>
                            <span className="input-group-text">#Evento</span>
                            <input
                                type="number"
                                min="1"
                                className="form-control"
                                placeholder="ID del evento"
                                value={eventIdInput}
                                onChange={(e) => setEventIdInput(e.target.value)}
                            />
                            <button type="submit" className="btn btn-primary">
                                <i className="bi bi-search"></i>
                            </button>
                        </div>

                        <div className="btn-group btn-group-sm" role="group">
                            <button
                                type="button"
                                className={`btn ${reportType === 'report' ? 'btn-primary' : 'btn-outline-secondary'}`}
                                onClick={() => setReportType('report')}
                            >
                                Reporte completo
                            </button>
                            <button
                                type="button"
                                className={`btn ${reportType === 'added' ? 'btn-primary' : 'btn-outline-secondary'}`}
                                onClick={() => setReportType('added')}
                            >
                                Agregados en nota (n)
                            </button>
                        </div>

                        {products.length > 0 && (
                            <div className="ms-auto d-flex gap-3 small">
                                <span>
                                    Faltantes: <strong className="text-danger">{totalMissing}</strong>
                                </span>
                                {totalReplacementCost > 0 && (
                                    <span>
                                        Reposición est.: <strong>{formatMoney(totalReplacementCost)}</strong>
                                    </span>
                                )}
                            </div>
                        )}
                    </form>

                    {loading ? (
                        <div className="text-center py-4 text-muted">
                            <span className="spinner-border spinner-border-sm me-2"></span>
                            Consultando nota de pérdida…
                        </div>
                    ) : error ? (
                        <div className="alert alert-danger mb-0">{error}</div>
                    ) : !activeEventId ? (
                        <div className="text-center py-4 text-muted">
                            Ingresa un número de evento para consultar sus productos de nota de pérdida.
                        </div>
                    ) : products.length === 0 ? (
                        <div className="text-center py-4 text-muted">
                            No se encontraron productos para el evento #{activeEventId} con este filtro.
                        </div>
                    ) : (
                        <div className="table-responsive">
                            <table className="table table-sm table-hover align-middle mb-0 table-custom">
                                <thead>
                                    <tr>
                                        <th>Producto</th>
                                        <th>Clave</th>
                                        <th className="text-center">Cantidad</th>
                                        <th className="text-center">Recibida</th>
                                        <th className="text-center">Faltante</th>
                                        <th className="text-end">P. Renta</th>
                                        <th className="text-end">P. Reposición</th>
                                        <th className="text-center">Origen</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {products.map((item) => (
                                        <tr key={item.id}>
                                            <td>
                                                <div className="d-flex align-items-center gap-2">
                                                    <img
                                                        src={getProductImageUrl(item.imagen)}
                                                        alt={item.producto}
                                                        className="inv-product-thumb"
                                                        onError={(e) => {
                                                            e.currentTarget.style.display = 'none';
                                                        }}
                                                    />
                                                    <span className="fw-semibold">{item.producto}</span>
                                                </div>
                                            </td>
                                            <td className="text-muted">{item.clave || '—'}</td>
                                            <td className="text-center fw-semibold">{item.cantidad}</td>
                                            <td className="text-center">{item.cantidad_recibida}</td>
                                            <td className="text-center">
                                                <span
                                                    className={`inv-stock-pill ${
                                                        item.perdida > 0 ? 'neg' : 'ok'
                                                    }`}
                                                >
                                                    {item.perdida}
                                                </span>
                                            </td>
                                            <td className="text-end">{formatMoney(item.precio_renta)}</td>
                                            <td className="text-end">{formatMoney(item.precio_reposicion)}</td>
                                            <td className="text-center">
                                                <span className="badge bg-secondary">
                                                    {item.agregado_en === 'n' ? 'Nota (n)' : item.agregado_en || 'c'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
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
