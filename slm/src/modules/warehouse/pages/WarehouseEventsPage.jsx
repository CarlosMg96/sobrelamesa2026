import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import { openEventPdfById } from '../../events/utils/quotePdfTemplate';
import InternalCommentsModal from '../components/InternalCommentsModal';
import RemissionSignatureModal from '../components/RemissionSignatureModal';
import WarehouseDetailModal from '../components/WarehouseDetailModal';
import WarehouseKanbanCard from '../components/WarehouseKanbanCard';
import {
    completeWarehouseEventService,
    getWarehouseEventsService,
    RANGE_PRESETS,
    updateWarehouseColumnService,
    WAREHOUSE_COLUMNS,
} from '../services/warehouse.service';
import '../styles/warehouse.css';

export default function WarehouseEventsPage() {
    const [viewMode, setViewMode] = useState('kanban'); // 'kanban' | 'table'
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(false);

    // Filters
    const [rangePreset, setRangePreset] = useState('default');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [appliedSearch, setAppliedSearch] = useState('');
    const [columnFilter, setColumnFilter] = useState('');
    const [agentFilter, setAgentFilter] = useState('');

    // Drag & Drop
    const [draggedEvent, setDraggedEvent] = useState(null);
    const [dragOverColumn, setDragOverColumn] = useState(null);

    // Modals
    const [detailEventId, setDetailEventId] = useState(null);
    const [signatureEvent, setSignatureEvent] = useState(null);
    const [commentsEvent, setCommentsEvent] = useState(null);

    const loadEvents = useCallback(
        async (overrides = {}) => {
            const params = {
                range: overrides.range !== undefined ? overrides.range : rangePreset,
                search: overrides.search !== undefined ? overrides.search : appliedSearch,
                startDate: overrides.startDate !== undefined ? overrides.startDate : startDate,
                endDate: overrides.endDate !== undefined ? overrides.endDate : endDate,
            };

            setLoading(true);
            try {
                const res = await getWarehouseEventsService(params);
                const list = res?.data?.events || [];
                setEvents(list);
            } catch (err) {
                console.error('Error cargando eventos de almacén:', err);
                showToast('Error al cargar los eventos en curso', 'error');
            } finally {
                setLoading(false);
            }
        },
        [rangePreset, appliedSearch, startDate, endDate]
    );

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    // Unique agents for client-side filter
    const agentOptions = useMemo(() => {
        const map = new Map();
        events.forEach((ev) => {
            if (ev.agenteId && ev.agente) {
                map.set(String(ev.agenteId), ev.agente);
            }
        });
        return Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [events]);

    // Apply client-side column + agent filters
    const filteredEvents = useMemo(() => {
        return events.filter((ev) => {
            if (columnFilter && ev.column !== columnFilter) return false;
            if (agentFilter && String(ev.agenteId) !== String(agentFilter)) return false;
            return true;
        });
    }, [events, columnFilter, agentFilter]);

    // Counts per column (computed over agent-filtered list so KPI chips stay accurate)
    const columnCounts = useMemo(() => {
        const counts = {
            confirmado: 0,
            preparacion: 0,
            listos: 0,
            transito: 0,
            con_nota: 0,
            recibido: 0,
        };
        events.forEach((ev) => {
            if (agentFilter && String(ev.agenteId) !== String(agentFilter)) return;
            if (counts[ev.column] !== undefined) {
                counts[ev.column] += 1;
            }
        });
        return counts;
    }, [events, agentFilter]);

    // Events grouped by column for Kanban view
    const groupedByColumn = useMemo(() => {
        const groups = {};
        WAREHOUSE_COLUMNS.forEach((c) => {
            groups[c.key] = [];
        });
        filteredEvents.forEach((ev) => {
            const key = groups[ev.column] ? ev.column : 'confirmado';
            groups[key].push(ev);
        });
        return groups;
    }, [filteredEvents]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setAppliedSearch(searchInput.trim());
    };

    const handleClearFilters = () => {
        setSearchInput('');
        setAppliedSearch('');
        setStartDate('');
        setEndDate('');
        setRangePreset('default');
        setColumnFilter('');
        setAgentFilter('');
    };

    const handleSelectPreset = (presetKey) => {
        setStartDate('');
        setEndDate('');
        setRangePreset(presetKey);
    };

    const handleApplyCustomRange = () => {
        if (!startDate || !endDate) {
            showToast('Selecciona fecha inicial y final', 'warning');
            return;
        }
        if (startDate > endDate) {
            showToast('La fecha inicial no puede ser mayor a la final', 'warning');
            return;
        }
        loadEvents({ startDate, endDate });
    };

    const handleMoveColumn = async (event, targetColumn) => {
        if (!event || !targetColumn || event.column === targetColumn) return;

        try {
            await updateWarehouseColumnService(event.id, targetColumn);
            showToast('Estado de almacén actualizado', 'success');

            if (targetColumn === 'recibido') {
                await completeWarehouseEventService(event.id);
                showToast('Evento completado y recibido al 100%', 'success');
            }

            await loadEvents();

            if (targetColumn === 'con_nota') {
                setDetailEventId(event.id);
            }
        } catch (err) {
            console.error('Error moviendo columna:', err);
            showToast('Error al cambiar el estado del evento', 'error');
        }
    };

    const handleCompleteEvent = async (event) => {
        const confirmRes = await showConfirm({
            title: `Completar Evento #${event.folio}`,
            text: 'Se marcarán todos los productos como recibidos completos y el evento pasará a Recibido.',
            confirmButtonText: 'Sí, completar',
        });
        if (!confirmRes.isConfirmed) return;

        try {
            await completeWarehouseEventService(event.id);
            showToast('Evento recibido con éxito', 'success');
            await loadEvents();
        } catch (err) {
            console.error('Error completando evento:', err);
            showToast('Error al completar el evento', 'error');
        }
    };

    // Native HTML5 Drag & Drop handlers
    const handleDragStart = (e, event) => {
        setDraggedEvent(event);
        e.dataTransfer.effectAllowed = 'move';
        try {
            e.dataTransfer.setData('text/plain', String(event.id));
        } catch {
            // ignore in restricted environments
        }
    };

    const handleDragOver = (e, colKey) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverColumn !== colKey) {
            setDragOverColumn(colKey);
        }
    };

    const handleDragLeave = (colKey) => {
        if (dragOverColumn === colKey) {
            setDragOverColumn(null);
        }
    };

    const handleDrop = async (e, colKey) => {
        e.preventDefault();
        setDragOverColumn(null);
        const ev = draggedEvent;
        setDraggedEvent(null);
        if (!ev || ev.column === colKey) return;
        await handleMoveColumn(ev, colKey);
    };

    const visibleColumns = columnFilter
        ? WAREHOUSE_COLUMNS.filter((c) => c.key === columnFilter)
        : WAREHOUSE_COLUMNS;

    return (
        <div className="wh-page">
            {/* Header */}
            <div className="wh-header">
                <div>
                    <h2 className="wh-title">
                        <i className="bi bi-kanban text-primary" />
                        Almacén · Eventos en Curso
                    </h2>
                    <p className="wh-subtitle">
                        Control de preparación, entregas, recolecciones, firmas de remisión y devoluciones
                    </p>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <button
                        type="button"
                        className="wh-btn"
                        onClick={() => loadEvents()}
                        disabled={loading}
                    >
                        <i className={`bi bi-arrow-clockwise ${loading ? 'spin' : ''}`} />
                        {loading ? 'Actualizando...' : 'Actualizar'}
                    </button>
                </div>
            </div>

            {/* KPI Strip */}
            <div className="wh-kpi-strip">
                <button
                    type="button"
                    className={`wh-kpi-chip ${columnFilter === '' ? 'active' : ''}`}
                    onClick={() => setColumnFilter('')}
                >
                    <i className="bi bi-layers" />
                    <span>Total:</span>
                    <strong>{events.length}</strong>
                </button>
                {WAREHOUSE_COLUMNS.map((col) => (
                    <button
                        key={col.key}
                        type="button"
                        className={`wh-kpi-chip ${columnFilter === col.key ? 'active' : ''}`}
                        onClick={() =>
                            setColumnFilter((prev) => (prev === col.key ? '' : col.key))
                        }
                    >
                        <span className="wh-kpi-dot" style={{ background: col.accent }} />
                        <span>{col.shortLabel}:</span>
                        <strong>{columnCounts[col.key] || 0}</strong>
                    </button>
                ))}
            </div>

            {/* Toolbar */}
            <div className="wh-toolbar">
                <div className="wh-toolbar-row">
                    {/* View Switcher */}
                    <div className="wh-view-switcher" role="group" aria-label="Cambiar vista">
                        <button
                            type="button"
                            className={`wh-view-btn ${viewMode === 'kanban' ? 'active' : ''}`}
                            onClick={() => setViewMode('kanban')}
                        >
                            <i className="bi bi-kanban" /> Tablero
                        </button>
                        <button
                            type="button"
                            className={`wh-view-btn ${viewMode === 'table' ? 'active' : ''}`}
                            onClick={() => setViewMode('table')}
                        >
                            <i className="bi bi-table" /> Lista
                        </button>
                    </div>

                    {/* Range Presets */}
                    <div className="wh-preset-group">
                        {RANGE_PRESETS.map((preset) => (
                            <button
                                key={preset.key}
                                type="button"
                                className={`wh-preset-btn ${
                                    !startDate && !endDate && rangePreset === preset.key
                                        ? 'active'
                                        : ''
                                }`}
                                onClick={() => handleSelectPreset(preset.key)}
                            >
                                {preset.label}
                            </button>
                        ))}
                    </div>

                    {/* Search */}
                    <form className="wh-search-box" onSubmit={handleSearchSubmit}>
                        <input
                            type="text"
                            className="wh-input"
                            style={{ flex: 1 }}
                            placeholder="Buscar por folio, cliente, empresa, agente..."
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                        />
                        <button type="submit" className="wh-btn wh-btn-primary">
                            <i className="bi bi-search" /> Buscar
                        </button>
                    </form>
                </div>

                <div className="wh-toolbar-row">
                    {/* Custom date range */}
                    <div className="wh-date-range">
                        <span className="wh-date-label">Rango personalizado:</span>
                        <input
                            type="date"
                            className="wh-input"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                        <span className="wh-date-label">a</span>
                        <input
                            type="date"
                            className="wh-input"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                        <button
                            type="button"
                            className="wh-btn"
                            onClick={handleApplyCustomRange}
                        >
                            <i className="bi bi-funnel" /> Aplicar fechas
                        </button>
                    </div>

                    {/* Agent & Status Filters */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                        <select
                            className="wh-input"
                            value={agentFilter}
                            onChange={(e) => setAgentFilter(e.target.value)}
                            aria-label="Filtrar por agente"
                        >
                            <option value="">Todos los agentes</option>
                            {agentOptions.map((ag) => (
                                <option key={ag.id} value={ag.id}>
                                    {ag.name}
                                </option>
                            ))}
                        </select>

                        <select
                            className="wh-input"
                            value={columnFilter}
                            onChange={(e) => setColumnFilter(e.target.value)}
                            aria-label="Filtrar por estatus"
                        >
                            <option value="">Todos los estatus</option>
                            {WAREHOUSE_COLUMNS.map((col) => (
                                <option key={col.key} value={col.key}>
                                    {col.label}
                                </option>
                            ))}
                        </select>

                        {(appliedSearch || startDate || endDate || columnFilter || agentFilter || rangePreset !== 'default') && (
                            <button
                                type="button"
                                className="wh-btn wh-btn-danger-outline"
                                onClick={handleClearFilters}
                            >
                                <i className="bi bi-x-circle" /> Limpiar
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Content: Kanban or Table */}
            {loading && events.length === 0 ? (
                <div className="wh-table-card wh-loading">
                    <i className="bi bi-arrow-repeat" /> Cargando eventos en curso...
                </div>
            ) : viewMode === 'kanban' ? (
                <div className="wh-kanban-board">
                    {visibleColumns.map((col) => {
                        const colEvents = groupedByColumn[col.key] || [];
                        return (
                            <div
                                key={col.key}
                                className={`wh-kanban-column ${
                                    dragOverColumn === col.key ? 'drag-over' : ''
                                }`}
                                onDragOver={(e) => handleDragOver(e, col.key)}
                                onDragLeave={() => handleDragLeave(col.key)}
                                onDrop={(e) => handleDrop(e, col.key)}
                            >
                                <div className="wh-kanban-header">
                                    <span className="wh-kanban-header-title">
                                        <i
                                            className={`bi ${col.icon}`}
                                            style={{ color: col.accent }}
                                        />
                                        {col.label}
                                    </span>
                                    <span className="wh-kanban-count">{colEvents.length}</span>
                                </div>

                                <div className="wh-kanban-items">
                                    {colEvents.length === 0 ? (
                                        <div className="wh-kanban-empty">
                                            Sin eventos en esta etapa
                                        </div>
                                    ) : (
                                        colEvents.map((ev) => (
                                            <WarehouseKanbanCard
                                                key={ev.id}
                                                event={ev}
                                                onDragStart={handleDragStart}
                                                onMoveColumn={handleMoveColumn}
                                                onOpenDetail={(id) => setDetailEventId(id)}
                                                onOpenSignature={(item) => setSignatureEvent(item)}
                                                onOpenComments={(item) => setCommentsEvent(item)}
                                                onCompleteEvent={handleCompleteEvent}
                                            />
                                        ))
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="wh-table-card">
                    <div className="wh-table-wrap">
                        <table className="wh-table">
                            <thead>
                                <tr>
                                    <th>Folio</th>
                                    <th>Entrega / Recolección</th>
                                    <th>Cliente / Empresa</th>
                                    <th>Evento / Agente</th>
                                    <th>Estatus</th>
                                    <th>Firma</th>
                                    <th>Piezas</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredEvents.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} style={{ textAlign: 'center', padding: '2rem' }}>
                                            No se encontraron eventos con los filtros actuales.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredEvents.map((ev) => (
                                        <tr key={ev.id}>
                                            <td>
                                                <strong>#{ev.folio}</strong>
                                            </td>
                                            <td>
                                                <div style={{ fontSize: '0.8rem' }}>
                                                    <div>
                                                        <i className="bi bi-truck" /> {ev.fechaEntrega || '—'}
                                                    </div>
                                                    <div style={{ color: 'var(--slm-text-subtitle)' }}>
                                                        <i className="bi bi-calendar-check" /> {ev.fechaRecoleccion || '—'}
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <div style={{ fontWeight: 600 }}>{ev.cliente}</div>
                                                {ev.empresa && (
                                                    <div style={{ fontSize: '0.76rem', color: 'var(--slm-text-subtitle)' }}>
                                                        {ev.empresa}
                                                    </div>
                                                )}
                                            </td>
                                            <td>
                                                <div>{ev.evento}</div>
                                                <div style={{ fontSize: '0.76rem', color: 'var(--slm-text-subtitle)' }}>
                                                    {ev.agente}
                                                </div>
                                            </td>
                                            <td>
                                                <span className={`wh-badge ${ev.column}`}>
                                                    {ev.columnLabel}
                                                </span>
                                            </td>
                                            <td>
                                                {ev.firmaRemision ? (
                                                    <span className="wh-badge recibido">
                                                        <i className="bi bi-pen-fill" /> Firmada
                                                    </span>
                                                ) : (
                                                    <span style={{ fontSize: '0.78rem', color: 'var(--slm-text-subtitle)' }}>
                                                        Pendiente
                                                    </span>
                                                )}
                                            </td>
                                            <td>
                                                {ev.totalCantidad > 0 ? (
                                                    <span>
                                                        <strong>{ev.totalRecibida}</strong> / {ev.totalCantidad}
                                                    </span>
                                                ) : (
                                                    '—'
                                                )}
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', alignItems: 'center' }}>
                                                    <button
                                                        type="button"
                                                        className="wh-icon-btn"
                                                        title="Checklist / Recibir productos"
                                                        onClick={() => setDetailEventId(ev.id)}
                                                    >
                                                        <i className="bi bi-box-seam" />
                                                    </button>
                                                    {ev.statusRecibido !== 2 && (
                                                        <button
                                                            type="button"
                                                            className={`wh-icon-btn ${ev.firmaRemision ? 'signed' : ''}`}
                                                            title="Firmar remisión"
                                                            onClick={() => setSignatureEvent(ev)}
                                                        >
                                                            <i className="bi bi-pen" />
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="wh-icon-btn warning"
                                                        title="Comentarios internos"
                                                        onClick={() => setCommentsEvent(ev)}
                                                    >
                                                        <i className="bi bi-chat-left-text" />
                                                    </button>
                                                    {ev.statusRecibido !== 1 && ev.statusRecibido !== 2 && (
                                                        <button
                                                            type="button"
                                                            className="wh-icon-btn success"
                                                            title="Completar devolución"
                                                            onClick={() => handleCompleteEvent(ev)}
                                                        >
                                                            <i className="bi bi-check-lg" />
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="wh-icon-btn"
                                                        title="PDF Logística"
                                                        onClick={() => openEventPdfById(ev.id, 'logistica')}
                                                    >
                                                        <i className="bi bi-file-earmark-spreadsheet" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="wh-icon-btn"
                                                        title="PDF Remisión"
                                                        onClick={() => openEventPdfById(ev.id, 'remision')}
                                                    >
                                                        <i className="bi bi-file-earmark-pdf" />
                                                    </button>
                                                    <select
                                                        className="wh-move-select"
                                                        aria-label="Cambiar columna"
                                                        value={ev.column}
                                                        onChange={(e) => handleMoveColumn(ev, e.target.value)}
                                                    >
                                                        {WAREHOUSE_COLUMNS.map((col) => (
                                                            <option key={col.key} value={col.key}>
                                                                {col.shortLabel}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Checklist & Detail Modal */}
            {detailEventId && (
                <WarehouseDetailModal
                    eventId={detailEventId}
                    onClose={() => setDetailEventId(null)}
                    onUpdated={() => loadEvents()}
                    onOpenSignature={(ev) => {
                        setDetailEventId(null);
                        setSignatureEvent(ev);
                    }}
                />
            )}

            {/* Signature Modal */}
            {signatureEvent && (
                <RemissionSignatureModal
                    event={signatureEvent}
                    onClose={() => setSignatureEvent(null)}
                    onSaved={() => loadEvents()}
                />
            )}

            {/* Internal Comments Modal */}
            {commentsEvent && (
                <InternalCommentsModal
                    event={commentsEvent}
                    onClose={() => setCommentsEvent(null)}
                    onChanged={() => loadEvents()}
                />
            )}
        </div>
    );
}
