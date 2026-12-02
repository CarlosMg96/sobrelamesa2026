import React, { useCallback, useEffect, useState } from 'react';
import {
    formatCurrencyMXN,
    formatDateShortES,
    formatNumber,
    formatPercent,
    getEventStatusMeta,
    getSalesBySolverService,
} from '../services/reports.service';

const DRILL_STATUS_OPTIONS = [
    { value: 'all', label: 'Todos' },
    { value: 'cotizados', label: 'Cotizados' },
    { value: 'confirmados', label: 'Confirmados' },
    { value: 'finalizados', label: 'Finalizados' },
    { value: 'pagados', label: 'Pagados' },
    { value: 'cancelados', label: 'Cancelados' },
];

export default function SalesBySolverTab({
    startDate,
    endDate,
    refreshKey,
    onDataLoaded,
    onError,
}) {
    const [dateBy, setDateBy] = useState('event');
    const [loading, setLoading] = useState(false);
    const [solvers, setSolvers] = useState([]);
    const [totals, setTotals] = useState(null);

    // Drill-down state
    const [selectedSolver, setSelectedSolver] = useState(null);
    const [drillStatus, setDrillStatus] = useState('all');
    const [drillEvents, setDrillEvents] = useState([]);
    const [drillLoading, setDrillLoading] = useState(false);

    const fetchSolvers = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getSalesBySolverService({ startDate, endDate, dateBy });
            const payload = res?.data || {};
            const list = payload.solvers || [];
            setSolvers(list);
            setTotals(payload.totals || null);
            onDataLoaded?.(list);
        } catch (err) {
            onError?.('Error al cargar ventas por Table Solver');
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, dateBy, onDataLoaded, onError]);

    useEffect(() => {
        fetchSolvers();
        setSelectedSolver(null);
        setDrillEvents([]);
    }, [fetchSolvers, refreshKey]);

    const fetchSolverEvents = useCallback(
        async (solver, statusFilter) => {
            if (!solver) return;
            setDrillLoading(true);
            try {
                const res = await getSalesBySolverService({
                    startDate,
                    endDate,
                    dateBy,
                    agenteId: solver.agente_id,
                    status: statusFilter,
                });
                setDrillEvents(res?.data?.events || []);
            } catch (err) {
                onError?.('Error al cargar detalle de eventos del Table Solver');
            } finally {
                setDrillLoading(false);
            }
        },
        [startDate, endDate, dateBy, onError]
    );

    const handleSelectSolver = (solver) => {
        setSelectedSolver(solver);
        setDrillStatus('all');
        fetchSolverEvents(solver, 'all');
    };

    const handleDrillStatusChange = (newStatus) => {
        setDrillStatus(newStatus);
        fetchSolverEvents(selectedSolver, newStatus);
    };

    const maxAmount = Math.max(...solvers.map((s) => s.monto_confirmado || 0), 1);

    return (
        <div>
            <div className="slm-table-card">
                <div className="rep-subtoolbar">
                    <div className="rep-subtoolbar-group">
                        <span className="fw-semibold" style={{ fontSize: '0.88rem' }}>
                            <i className="bi bi-people me-1 text-primary"></i>
                            Desempeño por Table Solver
                        </span>
                        <span className="rep-badge rep-badge-neutral">
                            {formatNumber(solvers.length)} agentes
                        </span>
                    </div>

                    <div className="rep-subtoolbar-group">
                        <div className="rep-segmented" role="group" aria-label="Criterio de fecha">
                            <button
                                type="button"
                                className={dateBy === 'event' ? 'active' : ''}
                                onClick={() => setDateBy('event')}
                            >
                                Fecha de evento
                            </button>
                            <button
                                type="button"
                                className={dateBy === 'quote' ? 'active' : ''}
                                onClick={() => setDateBy('quote')}
                            >
                                Fecha de cotización
                            </button>
                        </div>
                    </div>
                </div>

                <div className="table-responsive">
                    <table className="table table-custom mb-0">
                        <thead>
                            <tr>
                                <th>Table Solver</th>
                                <th className="text-end">Total</th>
                                <th className="text-end">Cotizados</th>
                                <th className="text-end">Confirmados</th>
                                <th className="text-end">Finalizados</th>
                                <th className="text-end">Cancelados</th>
                                <th className="text-end">Conversión</th>
                                <th className="text-end">Piezas</th>
                                <th className="text-end">Monto Confirmado</th>
                                <th className="text-center">Detalle</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="10" className="rep-empty-state">
                                        <div className="spinner-border spinner-border-sm text-primary me-2" />
                                        Cargando ventas por Table Solver...
                                    </td>
                                </tr>
                            ) : solvers.length === 0 ? (
                                <tr>
                                    <td colSpan="10" className="rep-empty-state">
                                        <i className="bi bi-inbox"></i>
                                        No hay eventos registrados en el periodo seleccionado.
                                    </td>
                                </tr>
                            ) : (
                                <>
                                    {solvers.map((s) => {
                                        const pctBar = Math.min(
                                            100,
                                            Math.round((s.monto_confirmado / maxAmount) * 100)
                                        );
                                        const isSelected =
                                            selectedSolver?.agente_id === s.agente_id;
                                        return (
                                            <tr
                                                key={s.agente_id}
                                                className={isSelected ? 'table-active' : ''}
                                            >
                                                <td>
                                                    <div className="fw-semibold">{s.agente_nombre}</div>
                                                    <div className="rep-bar-track">
                                                        <div
                                                            className="rep-bar-fill"
                                                            style={{ width: `${pctBar}%` }}
                                                        />
                                                    </div>
                                                </td>
                                                <td className="text-end fw-semibold">
                                                    {formatNumber(s.total_eventos)}
                                                </td>
                                                <td className="text-end">
                                                    <span className="rep-badge rep-badge-warning">
                                                        {formatNumber(s.cotizados)}
                                                    </span>
                                                </td>
                                                <td className="text-end">
                                                    <span className="rep-badge rep-badge-primary">
                                                        {formatNumber(s.confirmados)}
                                                    </span>
                                                </td>
                                                <td className="text-end">
                                                    <span className="rep-badge rep-badge-success">
                                                        {formatNumber(s.finalizados)}
                                                    </span>
                                                </td>
                                                <td className="text-end">
                                                    <span className="rep-badge rep-badge-danger">
                                                        {formatNumber(s.cancelados)}
                                                    </span>
                                                </td>
                                                <td className="text-end fw-semibold">
                                                    {formatPercent(s.tasa_conversion)}
                                                </td>
                                                <td className="text-end">
                                                    {formatNumber(s.total_piezas)}
                                                </td>
                                                <td className="text-end fw-bold">
                                                    {formatCurrencyMXN(s.monto_confirmado)}
                                                </td>
                                                <td className="text-center">
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-primary rounded-pill px-3"
                                                        onClick={() => handleSelectSolver(s)}
                                                    >
                                                        <i className="bi bi-list-ul me-1"></i>
                                                        Eventos
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {totals && (
                                        <tr className="rep-totals-row">
                                            <td>Total general</td>
                                            <td className="text-end">
                                                {formatNumber(totals.total_eventos)}
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(totals.cotizados)}
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(totals.confirmados)}
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(totals.finalizados)}
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(totals.cancelados)}
                                            </td>
                                            <td className="text-end">
                                                {formatPercent(totals.tasa_conversion)}
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(totals.total_piezas)}
                                            </td>
                                            <td className="text-end">
                                                {formatCurrencyMXN(totals.monto_confirmado)}
                                            </td>
                                            <td />
                                        </tr>
                                    )}
                                </>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {selectedSolver && (
                <div className="rep-drilldown-card">
                    <div className="rep-drilldown-header">
                        <div>
                            <strong style={{ fontSize: '0.92rem' }}>
                                <i className="bi bi-person-badge me-1 text-primary"></i>
                                Eventos de {selectedSolver.agente_nombre}
                            </strong>
                            <span className="rep-muted-sub ms-2">
                                ({formatNumber(drillEvents.length)} mostrados)
                            </span>
                        </div>
                        <div className="d-flex flex-wrap align-items-center gap-2">
                            <select
                                className="slm-pill-select"
                                value={drillStatus}
                                onChange={(e) => handleDrillStatusChange(e.target.value)}
                            >
                                {DRILL_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                            <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary rounded-pill"
                                onClick={() => setSelectedSolver(null)}
                            >
                                <i className="bi bi-x-lg"></i>
                            </button>
                        </div>
                    </div>

                    <div className="table-responsive">
                        <table className="table table-custom mb-0">
                            <thead>
                                <tr>
                                    <th>Folio</th>
                                    <th>Cliente / Empresa</th>
                                    <th>Fecha Evento</th>
                                    <th>Entrega / Recolección</th>
                                    <th>Estatus</th>
                                    <th className="text-end">Monto</th>
                                </tr>
                            </thead>
                            <tbody>
                                {drillLoading ? (
                                    <tr>
                                        <td colSpan="6" className="rep-empty-state">
                                            <div className="spinner-border spinner-border-sm text-primary me-2" />
                                            Cargando eventos...
                                        </td>
                                    </tr>
                                ) : drillEvents.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="rep-empty-state">
                                            No se encontraron eventos con este filtro.
                                        </td>
                                    </tr>
                                ) : (
                                    drillEvents.map((ev) => {
                                        const st = getEventStatusMeta(ev.estatus);
                                        return (
                                            <tr key={ev.evento_id}>
                                                <td className="fw-semibold">#{ev.evento_id}</td>
                                                <td>
                                                    <div className="fw-semibold">
                                                        {ev.cliente_nombre}
                                                    </div>
                                                    {ev.empresa && (
                                                        <div className="rep-muted-sub">
                                                            {ev.empresa}
                                                        </div>
                                                    )}
                                                </td>
                                                <td>{formatDateShortES(ev.fecha_evento)}</td>
                                                <td className="rep-muted-sub">
                                                    {formatDateShortES(ev.fecha_entrega)} →{' '}
                                                    {formatDateShortES(ev.fecha_recoleccion)}
                                                </td>
                                                <td>
                                                    <span className={`rep-badge ${st.className}`}>
                                                        {st.label}
                                                    </span>
                                                </td>
                                                <td className="text-end fw-semibold">
                                                    {formatCurrencyMXN(ev.monto_total)}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
