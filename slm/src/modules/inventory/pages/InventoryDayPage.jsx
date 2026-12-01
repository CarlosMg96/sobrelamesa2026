import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import DayEventDetailModal from '../components/DayEventDetailModal';
import MaintenanceInfoModal from '../components/MaintenanceInfoModal';
import {
    getInventoryDayCategoriesService,
    getInventoryDayDetailService,
    getInventoryDayEventDetailService,
    getInventoryDayMatrixService,
} from '../services/inventory.service';
import '../styles/inventory.css';

const DAY_NAMES = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
const MONTHS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const NOMBRE_W_MIN = 140;
const NOMBRE_W_MAX = 700;
const NOMBRE_W_DEFAULT = 240;

const todayIsoLocal = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const fmtDayLabel = (iso) => {
    const parts = String(iso || '').split('-');
    if (parts.length !== 3) return { name: '', sub: iso };
    const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    return {
        name: DAY_NAMES[d.getDay()] || '',
        sub: `${d.getDate()} ${MONTHS[d.getMonth()] || ''}`,
    };
};

const availClass = (v) => {
    if (v < 0) return 'neg';
    if (v === 0) return 'zero';
    return 'ok';
};

export default function InventoryDayPage() {
    // Filter state
    const [startDate, setStartDate] = useState(() => todayIsoLocal());
    const [days, setDays] = useState(3);
    const [categories, setCategories] = useState([]);
    const [categoria, setCategoria] = useState('');
    const [categoriesReady, setCategoriesReady] = useState(false);
    const [q, setQ] = useState('');
    const [maintenance, setMaintenance] = useState(true);

    // Matrix data & scope used for last load
    const [matrix, setMatrix] = useState(null);
    const [scope, setScope] = useState({ categoria: '', q: '', maintenance: true });
    const [heavyScopePrompt, setHeavyScopePrompt] = useState(false);
    const [loadingMatrix, setLoadingMatrix] = useState(false);
    const [loadError, setLoadError] = useState(null);
    const [busyCount, setBusyCount] = useState(0);

    // Expanded days + lazy-loaded day details cache
    const [expandedDays, setExpandedDays] = useState(() => new Set());
    const [loadingDays, setLoadingDays] = useState(() => new Set());
    const [dayDetails, setDayDetails] = useState({}); // date => { events, rows }

    // Event isolation state
    const [isolatedEvent, setIsolatedEvent] = useState(null); // eventId string
    const [isolatingEventId, setIsolatingEventId] = useState(null);
    const [eventProductsCache, setEventProductsCache] = useState({}); // evid => Set(pid)
    const [eventMetaCache, setEventMetaCache] = useState({}); // evid => { entrega }
    const pendingIsolateRef = useRef(null);

    // Modals
    const [detailEventId, setDetailEventId] = useState(null);
    const [maintModalOpen, setMaintModalOpen] = useState(false);

    // Resizable Producto column width
    const [nombreWidth, setNombreWidth] = useState(() => {
        try {
            const saved = parseInt(localStorage.getItem('idia_nombre_w'), 10);
            if (saved && saved >= NOMBRE_W_MIN && saved <= NOMBRE_W_MAX) return saved;
        } catch {
            // ignore
        }
        return NOMBRE_W_DEFAULT;
    });
    const resizeRef = useRef(null);

    // Sticky 2nd header row offset measurement
    const tableRef = useRef(null);
    const row1Ref = useRef(null);

    const busyStart = useCallback(() => setBusyCount((c) => c + 1), []);
    const busyEnd = useCallback(() => setBusyCount((c) => Math.max(0, c - 1)), []);

    // Load categories once and default to "textil" if present (matches legacy)
    useEffect(() => {
        let active = true;
        const fetchCats = async () => {
            try {
                const res = await getInventoryDayCategoriesService();
                if (!active) return;
                const list = res?.data?.categorias || [];
                setCategories(list);
                const textilCat = list.find((c) =>
                    String(c.categoria || '').toLowerCase().includes('textil')
                );
                if (textilCat) {
                    setCategoria(String(textilCat.id));
                }
            } catch (err) {
                console.error('Error cargando categorías de inventario por día:', err);
            } finally {
                if (active) setCategoriesReady(true);
            }
        };
        fetchCats();
        return () => {
            active = false;
        };
    }, []);

    // Load matrix
    const loadMatrix = useCallback(
        async (overrides = {}) => {
            const nextStart = overrides.startDate ?? startDate;
            const nextDays = overrides.days ?? days;
            const nextCat = overrides.categoria !== undefined ? overrides.categoria : categoria;
            const nextQ = overrides.q !== undefined ? overrides.q : q;
            const nextMaint = overrides.maintenance !== undefined ? overrides.maintenance : maintenance;

            setHeavyScopePrompt(false);
            setLoadError(null);
            setLoadingMatrix(true);
            busyStart();

            const nextScope = {
                categoria: nextCat,
                q: nextQ.trim(),
                maintenance: nextMaint,
            };
            setScope(nextScope);

            try {
                const res = await getInventoryDayMatrixService({
                    startDate: nextStart,
                    days: nextDays,
                    categoria: nextCat,
                    q: nextQ.trim(),
                    maintenance: nextMaint,
                });
                const payload = res?.data || null;
                setMatrix(payload);
                setExpandedDays(new Set());
                setDayDetails({});

                if (pendingIsolateRef.current) {
                    const evid = pendingIsolateRef.current;
                    pendingIsolateRef.current = null;
                    setIsolatedEvent(evid);
                } else {
                    setIsolatedEvent(null);
                }
            } catch (err) {
                pendingIsolateRef.current = null;
                setLoadError(err?.response?.data?.message || err?.message || 'Error al cargar datos');
            } finally {
                setLoadingMatrix(false);
                busyEnd();
            }
        },
        [startDate, days, categoria, q, maintenance, busyStart, busyEnd]
    );

    // Auto-load on filter change (debounced for q), skipping heavy scope (All + >7 days)
    const firstLoadDoneRef = useRef(false);
    useEffect(() => {
        if (!categoriesReady) return;

        const isHeavy = categoria === '' && Number(days) > 7;
        if (!firstLoadDoneRef.current) {
            firstLoadDoneRef.current = true;
            loadMatrix();
            return;
        }

        if (isHeavy) {
            setHeavyScopePrompt(true);
            setMatrix(null);
            return;
        }

        const timer = setTimeout(() => {
            loadMatrix();
        }, 350);

        return () => clearTimeout(timer);
    }, [categoriesReady, startDate, days, categoria, q, maintenance, loadMatrix]);

    // Sync sticky row2 top offset
    useLayoutEffect(() => {
        const sync = () => {
            if (!row1Ref.current || !tableRef.current) return;
            const h = Math.round(row1Ref.current.getBoundingClientRect().height);
            if (h > 0) {
                tableRef.current.style.setProperty('--idia-h1', `${h}px`);
            }
        };
        sync();
        window.addEventListener('resize', sync);
        return () => window.removeEventListener('resize', sync);
    }, [matrix, expandedDays]);

    // Column resizer handlers
    useEffect(() => {
        const onMove = (e) => {
            if (!resizeRef.current) return;
            const next = Math.max(
                NOMBRE_W_MIN,
                Math.min(NOMBRE_W_MAX, Math.round(resizeRef.current.w + (e.clientX - resizeRef.current.x)))
            );
            setNombreWidth(next);
        };
        const onUp = () => {
            if (!resizeRef.current) return;
            resizeRef.current = null;
            document.body.classList.remove('idia-resizing');
        };
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
        return () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
        };
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem('idia_nombre_w', String(nombreWidth));
        } catch {
            // ignore
        }
    }, [nombreWidth]);

    const handleResizerMouseDown = (e) => {
        e.preventDefault();
        resizeRef.current = { x: e.clientX, w: nombreWidth };
        document.body.classList.add('idia-resizing');
    };

    // Expand / collapse a day (lazy fetch)
    const setDayOpen = useCallback(
        async (date, open) => {
            const nev = matrix?.day_counts?.[date] || 0;
            if (nev === 0) return;

            if (!open) {
                setExpandedDays((prev) => {
                    const next = new Set(prev);
                    next.delete(date);
                    return next;
                });
                return;
            }

            if (dayDetails[date]) {
                setExpandedDays((prev) => new Set(prev).add(date));
                return;
            }

            setLoadingDays((prev) => new Set(prev).add(date));
            busyStart();
            try {
                const res = await getInventoryDayDetailService({
                    date,
                    categoria: scope.categoria,
                    q: scope.q,
                    maintenance: scope.maintenance,
                });
                const detail = res?.data || { events: [], rows: {} };
                setDayDetails((prev) => ({ ...prev, [date]: detail }));
                setExpandedDays((prev) => new Set(prev).add(date));
            } catch (err) {
                console.error('[inventario_dia] Error al cargar día:', err);
            } finally {
                setLoadingDays((prev) => {
                    const next = new Set(prev);
                    next.delete(date);
                    return next;
                });
                busyEnd();
            }
        },
        [matrix, dayDetails, scope, busyStart, busyEnd]
    );

    const handleToggleDay = (date) => {
        setDayOpen(date, !expandedDays.has(date));
    };

    const handleExpandAll = () => {
        if (!matrix?.days) return;
        matrix.days.forEach((d) => setDayOpen(d, true));
    };

    const handleCollapseAll = () => {
        setExpandedDays(new Set());
    };

    // Isolate products of an event
    const handleToggleIsolate = async (evId) => {
        const key = String(evId);
        if (isolatedEvent === key) {
            setIsolatedEvent(null);
            return;
        }

        if (eventProductsCache[key]) {
            setIsolatedEvent(key);
            return;
        }

        setIsolatingEventId(key);
        busyStart();
        try {
            const res = await getInventoryDayEventDetailService(evId);
            const data = res?.data || {};
            const pidSet = new Set((data.items || []).map((it) => String(it.producto_id)));
            setEventProductsCache((prev) => ({ ...prev, [key]: pidSet }));
            if (data.evento?.fecha_entrega) {
                setEventMetaCache((prev) => ({
                    ...prev,
                    [key]: { entrega: String(data.evento.fecha_entrega).substring(0, 10) },
                }));
            }
            setIsolatedEvent(key);
        } catch (err) {
            console.error('[inventario_dia] Error aislando evento:', err);
        } finally {
            setIsolatingEventId(null);
            busyEnd();
        }
    };

    const handleGoToEventDates = (evId) => {
        const meta = eventMetaCache[String(evId)];
        if (!meta?.entrega) return;
        pendingIsolateRef.current = String(evId);
        setStartDate(meta.entrega);
        loadMatrix({ startDate: meta.entrega });
    };

    // Visible products (applying event isolation if active)
    const { visibleProducts, isolatedInfo, oversoldCount } = useMemo(() => {
        const allProds = matrix?.products || [];
        const dayList = matrix?.days || [];

        let oversold = 0;
        for (const p of allProds) {
            for (const d of dayList) {
                const v = p.days && p.days[d] != null ? p.days[d] : p.stock;
                if (v < 0) oversold++;
            }
        }

        if (!isolatedEvent || !eventProductsCache[isolatedEvent]) {
            return { visibleProducts: allProds, isolatedInfo: null, oversoldCount: oversold };
        }

        const pidSet = eventProductsCache[isolatedEvent];
        const filtered = allProds.filter((p) => pidSet.has(String(p.id)));
        return {
            visibleProducts: filtered,
            isolatedInfo: { total: pidSet.size, matched: filtered.length },
            oversoldCount: oversold,
        };
    }, [matrix, isolatedEvent, eventProductsCache]);

    const dayList = matrix?.days || [];
    const dayCounts = matrix?.day_counts || {};
    const isolatedMeta = isolatedEvent ? eventMetaCache[isolatedEvent] : null;

    return (
        <div style={{ width: '100%' }}>
            {/* Header */}
            <div className="inv-page-header">
                <div>
                    <h4 className="inv-page-title">
                        <i className="bi bi-calendar3-week text-primary"></i>
                        <span>Inventario por día</span>
                    </h4>
                    <p className="inv-page-subtitle">
                        Disponibilidad de cada producto por día. Expande un día para ver el desglose por evento.
                    </p>
                </div>

                <div>
                    <Link
                        to="/inventory"
                        className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                    >
                        <i className="bi bi-boxes me-1"></i>
                        Inventario por rango
                    </Link>
                </div>
            </div>

            <div className="idia-wrap">
                {/* Toolbar */}
                <div className="idia-toolbar">
                    <div>
                        <label className="idia-toolbar-label">Fecha inicial</label>
                        <input
                            type="date"
                            className="form-control form-control-sm"
                            style={{ width: 165 }}
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                    </div>

                    <div>
                        <label className="idia-toolbar-label">Días</label>
                        <select
                            className="form-select form-select-sm"
                            style={{ width: 95 }}
                            value={days}
                            onChange={(e) => setDays(Number(e.target.value))}
                        >
                            <option value={3}>3</option>
                            <option value={7}>7</option>
                            <option value={14}>14</option>
                            <option value={30}>30</option>
                        </select>
                    </div>

                    <div>
                        <label className="idia-toolbar-label">Categoría</label>
                        <select
                            className="form-select form-select-sm"
                            style={{ width: 205 }}
                            value={categoria}
                            onChange={(e) => setCategoria(e.target.value)}
                        >
                            <option value="">Todas</option>
                            {categories.map((cat) => (
                                <option key={cat.id} value={String(cat.id)}>
                                    {cat.categoria}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="idia-toolbar-label">Buscar producto</label>
                        <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Clave o nombre"
                            style={{ width: 200 }}
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') loadMatrix();
                            }}
                        />
                    </div>

                    <div className="form-check mb-1 d-flex align-items-center">
                        <input
                            className="form-check-input mt-0"
                            type="checkbox"
                            id="idia-maint"
                            checked={maintenance}
                            onChange={(e) => setMaintenance(e.target.checked)}
                        />
                        <label
                            className="form-check-label ms-2 me-1"
                            htmlFor="idia-maint"
                            style={{ fontSize: '0.8rem' }}
                        >
                            Incluir mantenimiento
                        </label>
                        <button
                            type="button"
                            className="idia-info-btn"
                            title="¿Qué días de mantenimiento se consideran?"
                            aria-label="Información de mantenimiento"
                            onClick={() => setMaintModalOpen(true)}
                        >
                            <i className="bi bi-info-circle"></i>
                        </button>
                    </div>

                    <div className="d-flex flex-wrap gap-1">
                        <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={loadingMatrix}
                            onClick={() => loadMatrix()}
                        >
                            {loadingMatrix ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-1"></span>
                                    Actualizando…
                                </>
                            ) : (
                                <>
                                    <i className="bi bi-arrow-repeat me-1"></i>
                                    Actualizar
                                </>
                            )}
                        </button>
                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={handleExpandAll}
                            disabled={!matrix?.days?.length}
                        >
                            Expandir todo
                        </button>
                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={handleCollapseAll}
                            disabled={expandedDays.size === 0}
                        >
                            Colapsar todo
                        </button>
                    </div>
                </div>

                {/* Indeterminate Progress Bar */}
                <div
                    className={`idia-progress ${busyCount > 0 ? 'on' : ''}`}
                    role="progressbar"
                    aria-hidden={busyCount === 0}
                ></div>

                {/* Legend + Filter Banner + Summary */}
                <div className="idia-legend">
                    <span>
                        <span className="chip" style={{ background: '#dcfce7' }}></span>
                        Disponible
                    </span>
                    <span>
                        <span className="chip" style={{ background: '#fef3c7' }}></span>
                        Agotado (0)
                    </span>
                    <span>
                        <span className="chip" style={{ background: '#fee2e2' }}></span>
                        Sobrevendido (&lt;0)
                    </span>

                    {isolatedEvent && (
                        <span className="idia-filter-banner">
                            <i className="bi bi-funnel-fill text-warning"></i>
                            <span>
                                Sólo evento #{isolatedEvent}
                                {isolatedInfo && (
                                    <>
                                        {' · '}
                                        {isolatedInfo.matched} producto
                                        {isolatedInfo.matched === 1 ? '' : 's'}
                                        {isolatedInfo.matched !== isolatedInfo.total &&
                                            ` de ${isolatedInfo.total} (el resto está fuera del filtro actual)`}
                                    </>
                                )}
                            </span>
                            {isolatedMeta?.entrega && (
                                <>
                                    <span>·</span>
                                    <button
                                        type="button"
                                        className="idia-filter-link"
                                        onClick={() => handleGoToEventDates(isolatedEvent)}
                                    >
                                        ir a fechas del evento ({fmtDayLabel(isolatedMeta.entrega).sub})
                                    </button>
                                </>
                            )}
                            <span>·</span>
                            <button
                                type="button"
                                className="idia-filter-link"
                                onClick={() => setIsolatedEvent(null)}
                            >
                                mostrar todos
                            </button>
                        </span>
                    )}

                    {matrix?.products && matrix.products.length > 0 && (
                        <span className="ms-auto">
                            {matrix.products.length} productos · {dayList.length} días
                            {oversoldCount > 0 ? ` · ${oversoldCount} celdas sobrevendidas` : ''}
                            {matrix.maintenance ? ' · con mantenimiento' : ''}
                        </span>
                    )}
                </div>

                {/* Matrix Table */}
                <div className="idia-scroll">
                    <table
                        ref={tableRef}
                        className="idia"
                        style={{ '--col-nombre-w': `${nombreWidth}px` }}
                    >
                        {matrix && matrix.products && matrix.products.length > 0 && !heavyScopePrompt && (
                            <thead>
                                <tr ref={row1Ref} className="idia-days">
                                    <th className="sticky-col col-clave" rowSpan={2}>
                                        Clave
                                    </th>
                                    <th className="sticky-col col-nombre" rowSpan={2}>
                                        Producto
                                        <span
                                            className="col-resizer"
                                            title="Arrastra para ajustar el ancho"
                                            onMouseDown={handleResizerMouseDown}
                                        ></span>
                                    </th>
                                    <th className="sticky-col col-stock" rowSpan={2}>
                                        Stock
                                    </th>

                                    {dayList.map((d) => {
                                        const nev = dayCounts[d] || 0;
                                        const isOpen = expandedDays.has(d);
                                        const isDayLoading = loadingDays.has(d);
                                        const evList = isOpen ? dayDetails[d]?.events || [] : [];
                                        const colSpan = isOpen ? evList.length + 1 : 1;
                                        const lbl = fmtDayLabel(d);

                                        return (
                                            <th
                                                key={d}
                                                className="day-head"
                                                colSpan={colSpan}
                                                onClick={() => handleToggleDay(d)}
                                            >
                                                <span className="toggle">
                                                    {isDayLoading ? (
                                                        <i className="bi bi-arrow-repeat idia-spin"></i>
                                                    ) : nev === 0 ? (
                                                        '·'
                                                    ) : isOpen ? (
                                                        '−'
                                                    ) : (
                                                        '+'
                                                    )}
                                                </span>
                                                {lbl.name}
                                                <small>
                                                    {lbl.sub}
                                                    {nev > 0 ? ` · ${nev} ev` : ''}
                                                </small>
                                            </th>
                                        );
                                    })}
                                </tr>

                                <tr className="idia-sub">
                                    {dayList.map((d) => {
                                        const isOpen = expandedDays.has(d);
                                        const evList = isOpen ? dayDetails[d]?.events || [] : [];
                                        return (
                                            <React.Fragment key={`sub-${d}`}>
                                                <th className="day-sub">Disp.</th>
                                                {evList.map((ev) => {
                                                    const evKey = String(ev.id);
                                                    const isIsolated = isolatedEvent === evKey;
                                                    const isIsolating = isolatingEventId === evKey;
                                                    return (
                                                        <th key={`${d}-ev-${ev.id}`} className="ev-head">
                                                            <div className="ev-inner">
                                                                <span className="ev-id">#{ev.id}</span>
                                                                <span className="ev-cli">
                                                                    {ev.cliente || 'Sin cliente'}
                                                                </span>
                                                                <span className="ev-actions">
                                                                    <button
                                                                        type="button"
                                                                        className="ev-btn"
                                                                        title="Ver detalle / cotización"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setDetailEventId(ev.id);
                                                                        }}
                                                                    >
                                                                        <i className="bi bi-receipt"></i>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className={`ev-btn ${
                                                                            isIsolated ? 'active' : ''
                                                                        }`}
                                                                        title="Ver sólo productos de este evento"
                                                                        disabled={isIsolating}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            handleToggleIsolate(ev.id);
                                                                        }}
                                                                    >
                                                                        {isIsolating ? (
                                                                            <i className="bi bi-arrow-repeat idia-spin"></i>
                                                                        ) : (
                                                                            <i className="bi bi-funnel"></i>
                                                                        )}
                                                                    </button>
                                                                </span>
                                                            </div>
                                                        </th>
                                                    );
                                                })}
                                            </React.Fragment>
                                        );
                                    })}
                                </tr>
                            </thead>
                        )}

                        <tbody>
                            {loadingMatrix ? (
                                <tr>
                                    <td className="idia-empty">
                                        <i className="bi bi-arrow-repeat idia-spin me-2"></i>
                                        Cargando…
                                    </td>
                                </tr>
                            ) : loadError ? (
                                <tr>
                                    <td className="idia-empty text-danger">
                                        Error al cargar: {loadError}
                                    </td>
                                </tr>
                            ) : heavyScopePrompt ? (
                                <tr>
                                    <td className="idia-empty">
                                        Selección amplia (Todas · {days} días). Pulsa <b>Actualizar</b>{' '}
                                        para cargar.
                                    </td>
                                </tr>
                            ) : !matrix || !matrix.products || matrix.products.length === 0 ? (
                                <tr>
                                    <td className="idia-empty">
                                        No se encontraron productos con esos filtros.
                                    </td>
                                </tr>
                            ) : visibleProducts.length === 0 ? (
                                <tr>
                                    <td
                                        className="idia-empty"
                                        colSpan={3 + dayList.length}
                                    >
                                        Ningún producto de este evento coincide con los filtros actuales.
                                    </td>
                                </tr>
                            ) : (
                                visibleProducts.map((p, rowIdx) => (
                                    <tr key={p.id} className={rowIdx % 2 === 1 ? 'zebra' : ''}>
                                        <td className="sticky-col col-clave">{p.clave}</td>
                                        <td
                                            className="sticky-col col-nombre"
                                            title={p.categoria || ''}
                                        >
                                            {p.nombre}
                                        </td>
                                        <td className="sticky-col col-stock">{p.stock}</td>

                                        {dayList.map((d) => {
                                            const avail =
                                                p.days && p.days[d] != null ? p.days[d] : p.stock;
                                            const isOpen = expandedDays.has(d);
                                            const detail = isOpen ? dayDetails[d] : null;
                                            const evList = detail?.events || [];
                                            const evMap = detail?.rows?.[p.id] || {};

                                            return (
                                                <React.Fragment key={`${p.id}-${d}`}>
                                                    <td className={`avail ${availClass(avail)}`}>
                                                        {avail}
                                                    </td>
                                                    {evList.map((ev) => {
                                                        const qty = evMap[ev.id];
                                                        return (
                                                            <td
                                                                key={`${p.id}-${d}-${ev.id}`}
                                                                className={`ev-qty ${
                                                                    qty ? '' : 'empty'
                                                                }`}
                                                            >
                                                                {qty || '·'}
                                                            </td>
                                                        );
                                                    })}
                                                </React.Fragment>
                                            );
                                        })}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Event Detail Modal */}
            {detailEventId && (
                <DayEventDetailModal
                    eventId={detailEventId}
                    onClose={() => setDetailEventId(null)}
                />
            )}

            {/* Maintenance Info Modal */}
            <MaintenanceInfoModal
                open={maintModalOpen}
                onClose={() => setMaintModalOpen(false)}
            />
        </div>
    );
}
