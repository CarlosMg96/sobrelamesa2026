import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    formatCurrencyMXN,
    formatDateShortES,
    formatNumber,
    getTopClientsService,
} from '../services/reports.service';

export default function TopClientsTab({
    startDate,
    endDate,
    refreshKey,
    onDataLoaded,
    onError,
}) {
    const [sortBy, setSortBy] = useState('monto');
    const [limit, setLimit] = useState(50);
    const [quickFilter, setQuickFilter] = useState('');
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [totals, setTotals] = useState(null);

    const fetchTopClients = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getTopClientsService({ startDate, endDate, sortBy, limit });
            const payload = res?.data || {};
            const list = payload.items || [];
            setItems(list);
            setTotals(payload.totals || null);
            onDataLoaded?.(list);
        } catch (err) {
            onError?.('Error al cargar top de clientes');
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, sortBy, limit, onDataLoaded, onError]);

    useEffect(() => {
        fetchTopClients();
    }, [fetchTopClients, refreshKey]);

    const filteredItems = useMemo(() => {
        const term = quickFilter.trim().toLowerCase();
        if (!term) return items;
        return items.filter(
            (c) =>
                (c.nombre || '').toLowerCase().includes(term) ||
                (c.empresa || '').toLowerCase().includes(term) ||
                (c.agente_nombre || '').toLowerCase().includes(term)
        );
    }, [items, quickFilter]);

    const maxRevenue = Math.max(...filteredItems.map((c) => c.total_recaudado || 0), 1);

    return (
        <div className="slm-table-card">
            <div className="rep-subtoolbar">
                <div className="rep-subtoolbar-group">
                    <div className="rep-segmented" role="group" aria-label="Ordenar clientes">
                        <button
                            type="button"
                            className={sortBy === 'monto' ? 'active' : ''}
                            onClick={() => setSortBy('monto')}
                        >
                            Por monto recaudado
                        </button>
                        <button
                            type="button"
                            className={sortBy === 'eventos' ? 'active' : ''}
                            onClick={() => setSortBy('eventos')}
                        >
                            Por # de eventos
                        </button>
                    </div>

                    <select
                        className="slm-pill-select"
                        value={limit}
                        onChange={(e) => setLimit(Number(e.target.value))}
                    >
                        <option value={25}>Top 25</option>
                        <option value={50}>Top 50</option>
                        <option value={100}>Top 100</option>
                    </select>
                </div>

                <div className="rep-subtoolbar-group">
                    <input
                        type="text"
                        className="rep-search-input"
                        placeholder="Filtrar cliente, empresa o agente..."
                        value={quickFilter}
                        onChange={(e) => setQuickFilter(e.target.value)}
                    />
                </div>
            </div>

            <div className="table-responsive">
                <table className="table table-custom mb-0">
                    <thead>
                        <tr>
                            <th style={{ width: '56px' }}>#</th>
                            <th>Cliente / Empresa</th>
                            <th>Contacto</th>
                            <th>Table Solver</th>
                            <th className="text-end">Eventos</th>
                            <th className="text-end">Ticket Promedio</th>
                            <th>Último Evento</th>
                            <th className="text-end">Total Recaudado</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="8" className="rep-empty-state">
                                    <div className="spinner-border spinner-border-sm text-primary me-2" />
                                    Cargando top de clientes...
                                </td>
                            </tr>
                        ) : filteredItems.length === 0 ? (
                            <tr>
                                <td colSpan="8" className="rep-empty-state">
                                    <i className="bi bi-award"></i>
                                    No hay clientes con eventos confirmados en este periodo.
                                </td>
                            </tr>
                        ) : (
                            <>
                                {filteredItems.map((client, idx) => {
                                    const rank = idx + 1;
                                    const rankClass =
                                        rank === 1
                                            ? 'top-1'
                                            : rank === 2
                                            ? 'top-2'
                                            : rank === 3
                                            ? 'top-3'
                                            : '';
                                    const pctBar = Math.min(
                                        100,
                                        Math.round((client.total_recaudado / maxRevenue) * 100)
                                    );
                                    return (
                                        <tr key={client.cliente_id}>
                                            <td>
                                                <span className={`rep-rank-pill ${rankClass}`}>
                                                    {rank}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="fw-semibold">{client.nombre}</div>
                                                {client.empresa && (
                                                    <div className="rep-muted-sub">
                                                        {client.empresa}
                                                    </div>
                                                )}
                                                <div className="rep-bar-track">
                                                    <div
                                                        className="rep-bar-fill"
                                                        style={{ width: `${pctBar}%` }}
                                                    />
                                                </div>
                                            </td>
                                            <td>
                                                <div style={{ fontSize: '0.8rem' }}>
                                                    {client.email || '-'}
                                                </div>
                                                {client.telefono && (
                                                    <div className="rep-muted-sub">
                                                        {client.telefono}
                                                    </div>
                                                )}
                                            </td>
                                            <td>{client.agente_nombre || '-'}</td>
                                            <td className="text-end">
                                                <span className="rep-badge rep-badge-primary">
                                                    {formatNumber(client.conteo_eventos)}
                                                </span>
                                            </td>
                                            <td className="text-end">
                                                {formatCurrencyMXN(client.ticket_promedio)}
                                            </td>
                                            <td>{formatDateShortES(client.ultimo_evento)}</td>
                                            <td className="text-end fw-bold text-success">
                                                {formatCurrencyMXN(client.total_recaudado)}
                                            </td>
                                        </tr>
                                    );
                                })}
                                {totals && !quickFilter && (
                                    <tr className="rep-totals-row">
                                        <td colSpan="4">
                                            Totales ({formatNumber(totals.total_clientes)} clientes)
                                        </td>
                                        <td className="text-end">
                                            {formatNumber(totals.total_eventos)}
                                        </td>
                                        <td colSpan="2" />
                                        <td className="text-end">
                                            {formatCurrencyMXN(totals.total_recaudado)}
                                        </td>
                                    </tr>
                                )}
                            </>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
