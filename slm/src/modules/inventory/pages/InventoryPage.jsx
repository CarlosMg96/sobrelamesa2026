import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { showToast } from '../../../shared/utils/alerts';
import LossNoteReportModal from '../components/LossNoteReportModal';
import ProductEventsModal from '../components/ProductEventsModal';
import {
    getInventoryAllService,
    getInventoryRangeService,
    getProductImageUrl,
} from '../services/inventory.service';
import '../styles/inventory.css';

const getCurrentMonthRange = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const first = new Date(y, m, 1);
    const last = new Date(y, m + 1, 0);
    const fmt = (dt) =>
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
            dt.getDate()
        ).padStart(2, '0')}`;
    return { startDate: fmt(first), endDate: fmt(last) };
};

const stockPillClass = (val) => {
    if (val < 0) return 'neg';
    if (val === 0) return 'zero';
    return 'ok';
};

export default function InventoryPage() {
    const defaultRange = useMemo(() => getCurrentMonthRange(), []);

    const [mode, setMode] = useState('range'); // 'range' | 'all'
    const [startDate, setStartDate] = useState(defaultRange.startDate);
    const [endDate, setEndDate] = useState(defaultRange.endDate);
    const [appliedRange, setAppliedRange] = useState(defaultRange);

    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);

    // Search & pagination
    const [searchInput, setSearchInput] = useState('');
    const [pageNumber, setPageNumber] = useState(1);
    const [pageLength, setPageLength] = useState(50);

    // Modals
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [lossNoteModal, setLossNoteModal] = useState({ open: false, eventId: null });

    const loadRangeInventory = useCallback(async (from, to, silent = false) => {
        if (!from || !to) {
            showToast('Selecciona un rango de fechas válido', 'warning');
            return;
        }
        if (from > to) {
            showToast('La fecha inicial no puede ser mayor a la final', 'warning');
            return;
        }

        setLoading(true);
        try {
            const res = await getInventoryRangeService(from, to);
            const list = res?.data?.inventario || [];
            setRows(list);
            setAppliedRange({ startDate: from, endDate: to });
            setPageNumber(1);
            if (!silent) {
                if (list.length === 0) {
                    showToast('No hay productos con movimientos en ese rango', 'info');
                } else {
                    showToast(`Inventario cargado (${list.length} productos)`, 'success');
                }
            }
        } catch (err) {
            console.error('Error cargando inventario por rango:', err);
            showToast('Error al consultar inventario por rango', 'error');
        } finally {
            setLoading(false);
        }
    }, []);

    const loadAllInventory = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getInventoryAllService();
            const list = res?.data?.inventario || [];
            setRows(list);
            setPageNumber(1);
        } catch (err) {
            console.error('Error cargando inventario general:', err);
            showToast('Error al consultar todos los productos', 'error');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (mode === 'range') {
            loadRangeInventory(defaultRange.startDate, defaultRange.endDate, true);
        } else {
            loadAllInventory();
        }
    }, [mode, defaultRange.startDate, defaultRange.endDate, loadRangeInventory, loadAllInventory]);

    const handleConsultRange = (e) => {
        e.preventDefault();
        if (mode !== 'range') {
            setMode('range');
        }
        loadRangeInventory(startDate, endDate, false);
    };

    const handleCurrentMonth = () => {
        const current = getCurrentMonthRange();
        setStartDate(current.startDate);
        setEndDate(current.endDate);
        setMode('range');
        loadRangeInventory(current.startDate, current.endDate, false);
    };

    // Normalized rows for unified rendering + search
    const normalizedRows = useMemo(() => {
        if (mode === 'range') {
            return rows.map((r) => ({
                id: r.producto_ids,
                clave: r.clave || '',
                producto: r.producto || '',
                imagen: r.imagen || 'default.png',
                stockInicial: r.stock_inicial ?? r.cantidad_productos ?? r.totalP ?? 0,
                stockTotal: r.totalP ?? 0,
                ocupado: r.cantidad_movimiento ?? 0,
                disponible: r.stock_disponible ?? (r.totalP ?? 0) - (r.cantidad_movimiento ?? 0),
            }));
        }

        return rows.map((r) => ({
            id: r.id,
            clave: r.clave || '',
            producto: r.producto || '',
            imagen: r.imagen || 'default.png',
            stockInicial: null,
            stockTotal: r.stock ?? 0,
            ocupado: r.extras?.ocupado ?? 0,
            disponible: r.extras?.total ?? 0,
        }));
    }, [rows, mode]);

    const filteredRows = useMemo(() => {
        const q = searchInput.trim().toLowerCase();
        if (!q) return normalizedRows;
        return normalizedRows.filter(
            (item) =>
                item.producto.toLowerCase().includes(q) ||
                item.clave.toLowerCase().includes(q) ||
                String(item.id).includes(q)
        );
    }, [normalizedRows, searchInput]);

    const totalCount = filteredRows.length;
    const totalPages = Math.ceil(totalCount / pageLength) || 1;
    const safePage = Math.min(pageNumber, totalPages);
    const startItem = totalCount > 0 ? (safePage - 1) * pageLength + 1 : 0;
    const endItem = totalCount > 0 ? Math.min(safePage * pageLength, totalCount) : 0;

    const paginatedRows = useMemo(() => {
        const startIdx = (safePage - 1) * pageLength;
        return filteredRows.slice(startIdx, startIdx + pageLength);
    }, [filteredRows, safePage, pageLength]);

    const summaryStats = useMemo(() => {
        let oversold = 0;
        let soldOut = 0;
        for (const r of filteredRows) {
            if (r.disponible < 0) oversold++;
            else if (r.disponible === 0) soldOut++;
        }
        return { oversold, soldOut };
    }, [filteredRows]);

    return (
        <div style={{ width: '100%' }}>
            {/* Header */}
            <div className="inv-page-header">
                <div>
                    <h4 className="inv-page-title">
                        <i className="bi bi-boxes text-primary"></i>
                        <span>Inventario de Productos</span>
                    </h4>
                    <p className="inv-page-subtitle">
                        Consulta stock inicial, total, ocupado en eventos confirmados y disponibilidad por rango de fechas.
                    </p>
                </div>

                <div className="d-flex flex-wrap gap-2">
                    <button
                        type="button"
                        className="btn btn-outline-warning btn-sm rounded-pill px-3"
                        onClick={() => setLossNoteModal({ open: true, eventId: null })}
                    >
                        <i className="bi bi-file-earmark-medical me-1"></i>
                        Reporte Nota de Pérdida
                    </button>
                    <Link
                        to="/inventory/day"
                        className="btn btn-outline-primary btn-sm rounded-pill px-3"
                    >
                        <i className="bi bi-calendar3-week me-1"></i>
                        Inventario por día
                    </Link>
                </div>
            </div>

            {/* Filter Section */}
            <div className="filter-section">
                <div className="slm-filter-top-row">
                    {/* Search Pill */}
                    <div style={{ flex: 1, maxWidth: 420, minWidth: 240 }}>
                        <div className="slm-search-pill-container">
                            <span className="slm-search-pill-icon">
                                <i className="bi bi-search"></i>
                            </span>
                            <input
                                type="text"
                                className="slm-search-pill-input"
                                placeholder="Filtrar por producto o clave..."
                                value={searchInput}
                                onChange={(e) => {
                                    setSearchInput(e.target.value);
                                    setPageNumber(1);
                                }}
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    className="slm-search-pill-clear-btn"
                                    title="Limpiar búsqueda"
                                    onClick={() => {
                                        setSearchInput('');
                                        setPageNumber(1);
                                    }}
                                >
                                    <i className="bi bi-x-circle-fill"></i>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Mode Switcher */}
                    <div className="slm-filter-top-actions">
                        <div className="btn-group btn-group-sm" role="group">
                            <button
                                type="button"
                                className={`btn ${
                                    mode === 'range' ? 'btn-primary' : 'btn-outline-secondary'
                                }`}
                                onClick={() => setMode('range')}
                            >
                                <i className="bi bi-calendar-range me-1"></i>
                                Por rango de fechas
                            </button>
                            <button
                                type="button"
                                className={`btn ${
                                    mode === 'all' ? 'btn-primary' : 'btn-outline-secondary'
                                }`}
                                onClick={() => setMode('all')}
                            >
                                <i className="bi bi-list-ul me-1"></i>
                                Todos los productos
                            </button>
                        </div>
                    </div>
                </div>

                {/* Row 2: Date Range Picker */}
                {mode === 'range' && (
                    <form onSubmit={handleConsultRange} className="slm-filter-row">
                        <div className="slm-filter-label">
                            <i className="far fa-calendar-alt text-muted"></i> Rango de fechas:
                        </div>

                        <input
                            type="date"
                            className="slm-pill-input"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            aria-label="Fecha inicial"
                        />

                        <span className="text-muted small">a</span>

                        <input
                            type="date"
                            className="slm-pill-input"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            aria-label="Fecha final"
                        />

                        <button
                            type="submit"
                            className="btn btn-primary btn-sm rounded-pill px-3"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-1"></span>
                                    Consultando…
                                </>
                            ) : (
                                <>
                                    <i className="bi bi-search me-1"></i>
                                    Consultar
                                </>
                            )}
                        </button>

                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                            onClick={handleCurrentMonth}
                            disabled={loading}
                        >
                            Mes actual
                        </button>
                    </form>
                )}
            </div>

            {/* KPI Strip */}
            <div className="inv-kpi-strip">
                <div className="inv-kpi-chip">
                    <i className="bi bi-box-seam text-primary"></i>
                    <span>Productos:</span>
                    <strong>{totalCount}</strong>
                </div>
                {mode === 'range' && (
                    <div className="inv-kpi-chip">
                        <i className="bi bi-calendar-check text-info"></i>
                        <span>Rango activo:</span>
                        <strong>
                            {appliedRange.startDate} → {appliedRange.endDate}
                        </strong>
                    </div>
                )}
                {summaryStats.soldOut > 0 && (
                    <div className="inv-kpi-chip">
                        <i className="bi bi-exclamation-circle text-warning"></i>
                        <span>Agotados (0):</span>
                        <strong>{summaryStats.soldOut}</strong>
                    </div>
                )}
                {summaryStats.oversold > 0 && (
                    <div className="inv-kpi-chip">
                        <i className="bi bi-exclamation-triangle text-danger"></i>
                        <span>Sobrevendidos (&lt;0):</span>
                        <strong className="text-danger">{summaryStats.oversold}</strong>
                    </div>
                )}
            </div>

            {/* Table Card */}
            <div className="slm-table-card">
                <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0 table-custom">
                        <thead>
                            <tr>
                                <th className="text-center" style={{ width: 55 }}>
                                    #
                                </th>
                                <th>Producto</th>
                                <th className="text-center" style={{ width: 120 }}>
                                    Eventos
                                </th>
                                {mode === 'range' && (
                                    <th className="text-center">Stock Inicial</th>
                                )}
                                <th className="text-center">Stock Total</th>
                                <th className="text-center">
                                    {mode === 'range' ? (
                                        <>
                                            Stock Ocupado en el Rango
                                            <br />
                                            <small className="fw-normal text-muted">
                                                (Solo eventos confirmados)
                                            </small>
                                        </>
                                    ) : (
                                        'Stock Ocupado (Histórico)'
                                    )}
                                </th>
                                <th className="text-center">Stock Disponible</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={mode === 'range' ? 7 : 6} className="text-center py-5 text-muted">
                                        <span className="spinner-border spinner-border-sm me-2"></span>
                                        Consultando inventario…
                                    </td>
                                </tr>
                            ) : paginatedRows.length === 0 ? (
                                <tr>
                                    <td colSpan={mode === 'range' ? 7 : 6} className="text-center py-5 text-muted">
                                        <i className="bi bi-inbox fs-2 d-block mb-2"></i>
                                        No se encontraron productos para los criterios seleccionados.
                                    </td>
                                </tr>
                            ) : (
                                paginatedRows.map((item, idx) => (
                                    <tr key={item.id}>
                                        <td className="text-center text-muted">
                                            {(safePage - 1) * pageLength + idx + 1}
                                        </td>
                                        <td>
                                            <div className="d-flex align-items-center gap-2">
                                                <img
                                                    src={getProductImageUrl(item.imagen)}
                                                    alt={item.producto}
                                                    className="inv-product-thumb"
                                                    loading="lazy"
                                                    onError={(e) => {
                                                        e.currentTarget.style.display = 'none';
                                                    }}
                                                />
                                                <div>
                                                    <div className="fw-semibold">{item.producto}</div>
                                                    {item.clave && (
                                                        <small className="text-muted">{item.clave}</small>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="text-center">
                                            <button
                                                type="button"
                                                className="btn btn-secondary btn-sm rounded-pill px-3"
                                                onClick={() =>
                                                    setSelectedProduct({
                                                        id: item.id,
                                                        name: item.producto,
                                                        stock: item.stockTotal,
                                                    })
                                                }
                                            >
                                                <i className="bi bi-calendar-event me-1"></i>
                                                Eventos
                                            </button>
                                        </td>
                                        {mode === 'range' && (
                                            <td className="text-center">{item.stockInicial}</td>
                                        )}
                                        <td className="text-center fw-semibold">{item.stockTotal}</td>
                                        <td className="text-center">{item.ocupado}</td>
                                        <td className="text-center">
                                            <span
                                                className={`inv-stock-pill ${stockPillClass(
                                                    item.disponible
                                                )}`}
                                            >
                                                {item.disponible}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Row */}
                {totalCount > 0 && (
                    <div className="slm-pagination-row px-3 py-2">
                        <div className="d-flex align-items-center gap-2 small text-muted">
                            <span>
                                Mostrando {startItem} - {endItem} de {totalCount}
                            </span>
                            <select
                                className="slm-pill-select"
                                value={pageLength}
                                onChange={(e) => {
                                    setPageLength(Number(e.target.value));
                                    setPageNumber(1);
                                }}
                            >
                                <option value={25}>25 / pág</option>
                                <option value={50}>50 / pág</option>
                                <option value={100}>100 / pág</option>
                            </select>
                        </div>

                        <div className="d-flex align-items-center gap-1">
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                disabled={safePage <= 1}
                                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                            >
                                <i className="bi bi-chevron-left"></i>
                            </button>
                            <span className="px-2 small">
                                Página {safePage} de {totalPages}
                            </span>
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                disabled={safePage >= totalPages}
                                onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
                            >
                                <i className="bi bi-chevron-right"></i>
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Product Events Drill-down Modal */}
            {selectedProduct && (
                <ProductEventsModal
                    product={selectedProduct}
                    startDate={appliedRange.startDate}
                    endDate={appliedRange.endDate}
                    mode={mode}
                    onClose={() => setSelectedProduct(null)}
                    onOpenLossNote={(evId) => {
                        setSelectedProduct(null);
                        setLossNoteModal({ open: true, eventId: evId });
                    }}
                />
            )}

            {/* Loss Note Products Report Modal */}
            {lossNoteModal.open && (
                <LossNoteReportModal
                    initialEventId={lossNoteModal.eventId}
                    onClose={() => setLossNoteModal({ open: false, eventId: null })}
                />
            )}
        </div>
    );
}
