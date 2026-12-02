import React, { useCallback, useEffect, useState } from 'react';
import {
    formatCurrencyMXN,
    formatDateShortES,
    formatNumber,
    getEventStatusMeta,
    getProductsLossesService,
} from '../services/reports.service';

export default function ProductsLossesTab({
    startDate,
    endDate,
    refreshKey,
    onDataLoaded,
    onError,
}) {
    const [viewMode, setViewMode] = useState('products'); // 'products' | 'events'
    const [loading, setLoading] = useState(false);
    const [products, setProducts] = useState([]);
    const [events, setEvents] = useState([]);
    const [totals, setTotals] = useState(null);

    const fetchLosses = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getProductsLossesService({ startDate, endDate, limit: 150 });
            const payload = res?.data || {};
            const prods = payload.products || [];
            const evs = payload.events || [];
            setProducts(prods);
            setEvents(evs);
            setTotals(payload.totals || null);
            onDataLoaded?.({ products: prods, events: evs, viewMode });
        } catch (err) {
            onError?.('Error al cargar reporte de pérdidas');
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, onDataLoaded, onError, viewMode]);

    useEffect(() => {
        fetchLosses();
    }, [fetchLosses, refreshKey]);

    const handleViewModeChange = (nextMode) => {
        setViewMode(nextMode);
        onDataLoaded?.({ products, events, viewMode: nextMode });
    };

    const maxLost = Math.max(...products.map((p) => p.total_perdido || 0), 1);

    return (
        <div className="slm-table-card">
            <div className="rep-subtoolbar">
                <div className="rep-subtoolbar-group">
                    <div className="rep-segmented" role="group" aria-label="Vista de pérdidas">
                        <button
                            type="button"
                            className={viewMode === 'products' ? 'active' : ''}
                            onClick={() => handleViewModeChange('products')}
                        >
                            Por producto ({formatNumber(products.length)})
                        </button>
                        <button
                            type="button"
                            className={viewMode === 'events' ? 'active' : ''}
                            onClick={() => handleViewModeChange('events')}
                        >
                            Eventos con nota de pérdida ({formatNumber(events.length)})
                        </button>
                    </div>
                </div>

                {totals && (
                    <div className="rep-subtoolbar-group">
                        <span className="rep-badge rep-badge-danger">
                            <i className="bi bi-box-seam"></i>
                            {formatNumber(totals.total_piezas_perdidas)} piezas perdidas
                        </span>
                        <span className="rep-badge rep-badge-warning">
                            <i className="bi bi-currency-dollar"></i>
                            Reposición est.: {formatCurrencyMXN(totals.total_monto_perdido)}
                        </span>
                    </div>
                )}
            </div>

            {viewMode === 'products' ? (
                <div className="table-responsive">
                    <table className="table table-custom mb-0">
                        <thead>
                            <tr>
                                <th>Producto</th>
                                <th>Categoría</th>
                                <th className="text-end">Rentadas</th>
                                <th className="text-end">Recibidas</th>
                                <th className="text-end">Faltantes</th>
                                <th className="text-end">Eventos</th>
                                <th className="text-end">Monto Reposición Est.</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="rep-empty-state">
                                        <div className="spinner-border spinner-border-sm text-primary me-2" />
                                        Cargando pérdidas por producto...
                                    </td>
                                </tr>
                            ) : products.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="rep-empty-state">
                                        <i className="bi bi-check-circle text-success"></i>
                                        No se registraron faltantes de producto en este periodo.
                                    </td>
                                </tr>
                            ) : (
                                products.map((p) => {
                                    const pctBar = Math.min(
                                        100,
                                        Math.round((p.total_perdido / maxLost) * 100)
                                    );
                                    return (
                                        <tr key={p.producto_id}>
                                            <td>
                                                <div className="fw-semibold">{p.producto}</div>
                                                {p.clave && (
                                                    <div className="rep-muted-sub">
                                                        Clave: {p.clave}
                                                    </div>
                                                )}
                                                <div className="rep-bar-track">
                                                    <div
                                                        className="rep-bar-fill danger"
                                                        style={{ width: `${pctBar}%` }}
                                                    />
                                                </div>
                                            </td>
                                            <td>
                                                <span className="rep-badge rep-badge-neutral">
                                                    {p.categoria}
                                                </span>
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(p.piezas_rentadas)}
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(p.piezas_recibidas)}
                                            </td>
                                            <td className="text-end">
                                                <span className="rep-badge rep-badge-danger">
                                                    -{formatNumber(p.total_perdido)}
                                                </span>
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(p.eventos_afectados)}
                                            </td>
                                            <td className="text-end fw-bold text-danger">
                                                {formatCurrencyMXN(p.monto_perdido)}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="table-responsive">
                    <table className="table table-custom mb-0">
                        <thead>
                            <tr>
                                <th>Folio</th>
                                <th>Cliente / Empresa</th>
                                <th>Tipo Evento</th>
                                <th>Table Solver</th>
                                <th>Fecha Evento</th>
                                <th>Estatus</th>
                                <th className="text-end">Piezas Perdidas</th>
                                <th className="text-end">Monto Est.</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="8" className="rep-empty-state">
                                        <div className="spinner-border spinner-border-sm text-primary me-2" />
                                        Cargando eventos con nota de pérdida...
                                    </td>
                                </tr>
                            ) : events.length === 0 ? (
                                <tr>
                                    <td colSpan="8" className="rep-empty-state">
                                        <i className="bi bi-check-circle text-success"></i>
                                        No hay eventos con nota de pérdida en este periodo.
                                    </td>
                                </tr>
                            ) : (
                                events.map((ev) => {
                                    const st = getEventStatusMeta(ev.estatus);
                                    return (
                                        <tr key={ev.evento_id}>
                                            <td className="fw-semibold">#{ev.evento_id}</td>
                                            <td>
                                                <div className="fw-semibold">{ev.cliente}</div>
                                                {ev.empresa && (
                                                    <div className="rep-muted-sub">{ev.empresa}</div>
                                                )}
                                            </td>
                                            <td>{ev.tipo_evento}</td>
                                            <td>{ev.agente}</td>
                                            <td>{formatDateShortES(ev.fecha_evento)}</td>
                                            <td>
                                                <span className={`rep-badge ${st.className}`}>
                                                    {st.label}
                                                </span>
                                                {ev.status_recibido === 1 && (
                                                    <span className="rep-badge rep-badge-danger ms-1">
                                                        Nota pérdida
                                                    </span>
                                                )}
                                            </td>
                                            <td className="text-end fw-semibold text-danger">
                                                {formatNumber(ev.piezas_perdidas)}
                                            </td>
                                            <td className="text-end fw-bold">
                                                {formatCurrencyMXN(ev.monto_perdido)}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
