import React, { useCallback, useEffect, useState } from 'react';
import {
    formatCurrencyMXN,
    formatNumber,
    getTopProductsService,
} from '../services/reports.service';

const MODE_OPTIONS = [
    { value: 'rentados', label: 'Rentados (Confirmados / Finalizados)' },
    { value: 'liquidados', label: 'Liquidados' },
    { value: 'cotizados', label: 'Solo Cotizados' },
    { value: 'todos', label: 'Todos (No cancelados)' },
];

export default function TopProductsTab({
    startDate,
    endDate,
    refreshKey,
    onDataLoaded,
    onError,
}) {
    const [mode, setMode] = useState('rentados');
    const [categoriaId, setCategoriaId] = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [appliedSearch, setAppliedSearch] = useState('');
    const [limit, setLimit] = useState(50);

    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([]);
    const [categories, setCategories] = useState([]);
    const [totals, setTotals] = useState(null);

    const fetchTopProducts = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getTopProductsService({
                startDate,
                endDate,
                mode,
                limit,
                categoriaId: categoriaId || undefined,
                search: appliedSearch || undefined,
            });
            const payload = res?.data || {};
            const list = payload.items || [];
            setItems(list);
            if (Array.isArray(payload.categories) && payload.categories.length > 0) {
                setCategories(payload.categories);
            }
            setTotals(payload.totals || null);
            onDataLoaded?.(list);
        } catch (err) {
            onError?.('Error al cargar top de productos');
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, mode, limit, categoriaId, appliedSearch, onDataLoaded, onError]);

    useEffect(() => {
        fetchTopProducts();
    }, [fetchTopProducts, refreshKey]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setAppliedSearch(searchInput.trim());
    };

    const maxPieces = Math.max(...items.map((i) => i.total_piezas || 0), 1);

    return (
        <div className="slm-table-card">
            <div className="rep-subtoolbar">
                <div className="rep-subtoolbar-group">
                    <select
                        className="slm-pill-select"
                        value={mode}
                        onChange={(e) => setMode(e.target.value)}
                    >
                        {MODE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>

                    <select
                        className="slm-pill-select"
                        value={categoriaId}
                        onChange={(e) => setCategoriaId(e.target.value)}
                    >
                        <option value="">Todas las categorías</option>
                        {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                                {cat.categoria}
                            </option>
                        ))}
                    </select>

                    <select
                        className="slm-pill-select"
                        value={limit}
                        onChange={(e) => setLimit(Number(e.target.value))}
                    >
                        <option value={25}>Top 25</option>
                        <option value={50}>Top 50</option>
                        <option value={100}>Top 100</option>
                        <option value={200}>Top 200</option>
                    </select>
                </div>

                <form className="rep-subtoolbar-group" onSubmit={handleSearchSubmit}>
                    <input
                        type="text"
                        className="rep-search-input"
                        placeholder="Buscar producto o clave..."
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                    />
                    <button type="submit" className="btn btn-sm btn-primary rounded-pill px-3">
                        <i className="bi bi-search"></i>
                    </button>
                    {appliedSearch && (
                        <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary rounded-pill"
                            onClick={() => {
                                setSearchInput('');
                                setAppliedSearch('');
                            }}
                        >
                            Limpiar
                        </button>
                    )}
                </form>
            </div>

            <div className="table-responsive">
                <table className="table table-custom mb-0">
                    <thead>
                        <tr>
                            <th style={{ width: '56px' }}>#</th>
                            <th>Producto</th>
                            <th>Categoría</th>
                            <th className="text-end">Piezas</th>
                            <th className="text-end">Eventos</th>
                            <th className="text-end">Stock Actual</th>
                            <th className="text-end">Precio Prom.</th>
                            <th className="text-end">Monto Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="8" className="rep-empty-state">
                                    <div className="spinner-border spinner-border-sm text-primary me-2" />
                                    Cargando top de productos...
                                </td>
                            </tr>
                        ) : items.length === 0 ? (
                            <tr>
                                <td colSpan="8" className="rep-empty-state">
                                    <i className="bi bi-box-seam"></i>
                                    No se encontraron productos para el filtro seleccionado.
                                </td>
                            </tr>
                        ) : (
                            <>
                                {items.map((item, idx) => {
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
                                        Math.round((item.total_piezas / maxPieces) * 100)
                                    );
                                    return (
                                        <tr key={item.producto_id}>
                                            <td>
                                                <span className={`rep-rank-pill ${rankClass}`}>
                                                    {rank}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="fw-semibold">{item.producto}</div>
                                                {item.clave && (
                                                    <div className="rep-muted-sub">
                                                        Clave: {item.clave}
                                                    </div>
                                                )}
                                                <div className="rep-bar-track">
                                                    <div
                                                        className="rep-bar-fill success"
                                                        style={{ width: `${pctBar}%` }}
                                                    />
                                                </div>
                                            </td>
                                            <td>
                                                <span className="rep-badge rep-badge-neutral">
                                                    {item.categoria}
                                                </span>
                                            </td>
                                            <td className="text-end fw-bold">
                                                {formatNumber(item.total_piezas)}
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(item.total_eventos)}
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(item.stock_actual)}
                                            </td>
                                            <td className="text-end">
                                                {formatCurrencyMXN(item.precio_promedio)}
                                            </td>
                                            <td className="text-end fw-bold text-primary">
                                                {formatCurrencyMXN(item.monto_total)}
                                            </td>
                                        </tr>
                                    );
                                })}
                                {totals && (
                                    <tr className="rep-totals-row">
                                        <td colSpan="3">
                                            Totales ({formatNumber(totals.total_productos)}{' '}
                                            productos mostrados)
                                        </td>
                                        <td className="text-end">
                                            {formatNumber(totals.total_piezas)}
                                        </td>
                                        <td colSpan="3" />
                                        <td className="text-end">
                                            {formatCurrencyMXN(totals.monto_total)}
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
