import React, { useCallback, useEffect, useState } from 'react';
import {
    deleteProductService,
    duplicateProductService,
    getAllProductsExportService,
    getProductCategoriesService,
    getProductsListService,
    getProductStatisticsService,
    getProductSubcategoriesService,
    getProvidersService,
} from '../services/products.service';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import {
    exportProductsToCsv,
    formatCurrency,
    formatInteger,
    getProductImageUrl,
    handleProductImageError,
} from '../utils/productHelpers';
import ProductFormModal from '../components/ProductFormModal';
import StockAdjustModal from '../components/StockAdjustModal';
import ProductHistoryModal from '../components/ProductHistoryModal';
import ProductProvidersModal from '../components/ProductProvidersModal';
import CategoriesManager from '../components/CategoriesManager';
import ProvidersManager from '../components/ProvidersManager';
import '../styles/products.css';

export default function ListProducts() {
    const [activeTab, setActiveTab] = useState('catalog'); // 'catalog' | 'categories' | 'providers'

    // Catalog data
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [totalCount, setTotalCount] = useState(0);
    const [stats, setStats] = useState(null);

    // Reference lists
    const [categories, setCategories] = useState([]);
    const [subcategories, setSubcategories] = useState([]);
    const [providers, setProviders] = useState([]);

    // Filters & sorting
    const [pageNumber, setPageNumber] = useState(1);
    const [pageLength, setPageLength] = useState(25);
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [filterCategory, setFilterCategory] = useState('');
    const [filterSubcategory, setFilterSubcategory] = useState('');
    const [filterProvider, setFilterProvider] = useState('');
    const [sortColumn, setSortColumn] = useState('producto');
    const [sortOrder, setSortOrder] = useState('ASC');

    // UI state
    const [openDropdownId, setOpenDropdownId] = useState(null);
    const [exporting, setExporting] = useState(false);
    const [lightboxProduct, setLightboxProduct] = useState(null);

    // Modals
    const [formModalOpen, setFormModalOpen] = useState(false);
    const [editingProductId, setEditingProductId] = useState(null);
    const [stockModalProduct, setStockModalProduct] = useState(null);
    const [historyModalProduct, setHistoryModalProduct] = useState(null);
    const [providersModalProduct, setProvidersModalProduct] = useState(null);

    // Close row dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (!e.target.closest('.dropdown-action-container')) {
                setOpenDropdownId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Load reference catalogs (categories, subcategories, providers)
    const fetchReferenceCatalogs = useCallback(async () => {
        try {
            const [catRes, subRes, provRes] = await Promise.all([
                getProductCategoriesService(),
                getProductSubcategoriesService(),
                getProvidersService(),
            ]);
            setCategories(catRes?.data || []);
            setSubcategories(subRes?.data || []);
            setProviders(provRes?.data || []);
        } catch (err) {
            console.error('Error cargando catálogos de referencia:', err);
        }
    }, []);

    const fetchStatistics = useCallback(async () => {
        try {
            const res = await getProductStatisticsService();
            if (res?.data) setStats(res.data);
        } catch (err) {
            console.error('Error cargando estadísticas:', err);
        }
    }, []);

    const fetchProducts = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getProductsListService({
                pageNumber,
                pageLength,
                search: search.trim() || undefined,
                categoryId: filterCategory ? Number(filterCategory) : undefined,
                subcategoryId: filterSubcategory ? Number(filterSubcategory) : undefined,
                providerId: filterProvider ? Number(filterProvider) : undefined,
                sortColumn,
                sortOrder,
            });
            if (res?.data) {
                setProducts(res.data.data || []);
                setTotalCount(res.data.pagination?.total || 0);
            }
        } catch (err) {
            console.error('Error cargando productos:', err);
            showToast('Error al cargar el catálogo de productos', 'error');
        } finally {
            setLoading(false);
        }
    }, [
        pageNumber,
        pageLength,
        search,
        filterCategory,
        filterSubcategory,
        filterProvider,
        sortColumn,
        sortOrder,
    ]);

    useEffect(() => {
        fetchReferenceCatalogs();
        fetchStatistics();
    }, [fetchReferenceCatalogs, fetchStatistics]);

    useEffect(() => {
        if (activeTab === 'catalog') {
            fetchProducts();
        }
    }, [activeTab, fetchProducts]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setPageNumber(1);
        setSearch(searchInput);
    };

    const handleClearSearch = () => {
        setSearchInput('');
        setSearch('');
        setPageNumber(1);
    };

    const handleSort = (column) => {
        if (sortColumn === column) {
            setSortOrder((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'));
        } else {
            setSortColumn(column);
            setSortOrder('ASC');
        }
        setPageNumber(1);
    };

    const renderSortIcon = (col) => {
        if (sortColumn !== col) {
            return <i className="bi bi-arrow-down-up ms-1 text-muted opacity-50"></i>;
        }
        return (
            <i
                className={`bi ${
                    sortOrder === 'ASC' ? 'bi-arrow-up' : 'bi-arrow-down'
                } ms-1 text-primary`}
            ></i>
        );
    };

    const handleRefreshAfterMutation = () => {
        fetchProducts();
        fetchStatistics();
    };

    const handleOpenCreateProduct = () => {
        setEditingProductId(null);
        setFormModalOpen(true);
    };

    const handleOpenEditProduct = (product) => {
        setOpenDropdownId(null);
        setEditingProductId(product.id);
        setFormModalOpen(true);
    };

    const handleDuplicateProduct = async (product) => {
        setOpenDropdownId(null);
        const result = await showConfirm({
            title: '¿Duplicar producto?',
            text: `Se creará una copia de "${product.producto}" con sus mismas especificaciones y tarifas.`,
            confirmButtonText: 'Sí, duplicar',
            icon: 'question',
        });
        if (!result.isConfirmed) return;

        try {
            await duplicateProductService(product.id);
            showToast('Producto duplicado correctamente', 'success');
            handleRefreshAfterMutation();
        } catch (err) {
            console.error('Error duplicando producto:', err);
            showToast(err?.response?.data?.message || 'No se pudo duplicar el producto', 'error');
        }
    };

    const handleDeleteProduct = async (product) => {
        setOpenDropdownId(null);
        const result = await showConfirm({
            title: '¿Archivar este producto?',
            text: `"${product.producto}" dejará de estar disponible para nuevas cotizaciones y listados activos.`,
            confirmButtonText: 'Sí, archivar',
            icon: 'warning',
        });
        if (!result.isConfirmed) return;

        try {
            await deleteProductService(product.id);
            showToast('Producto archivado correctamente', 'success');
            handleRefreshAfterMutation();
        } catch (err) {
            console.error('Error archivando producto:', err);
            showToast(err?.response?.data?.message || 'No se pudo archivar el producto', 'error');
        }
    };

    const handleExportCatalog = async () => {
        setExporting(true);
        try {
            const res = await getAllProductsExportService();
            const list = res?.data || [];
            if (list.length === 0) {
                showToast('No hay productos activos para exportar', 'info');
                return;
            }
            exportProductsToCsv(list);
            showToast(`Exportados ${list.length} productos a CSV`, 'success');
        } catch (err) {
            console.error('Error exportando productos:', err);
            showToast('No se pudo exportar el catálogo', 'error');
        } finally {
            setExporting(false);
        }
    };

    const totalPages = Math.ceil(totalCount / pageLength) || 1;
    const startItem = totalCount > 0 ? (pageNumber - 1) * pageLength + 1 : 0;
    const endItem = totalCount > 0 ? Math.min(pageNumber * pageLength, totalCount) : 0;

    return (
        <div className="container-fluid py-3">
            {/* Header + Tabs */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                <div>
                    <h2 className="fw-bold mb-0">Productos</h2>
                    <p className="text-muted small mb-0">
                        Catálogo de mobiliario, categorías, subcategorías y proveedores
                    </p>
                </div>

                <div className="slm-products-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'catalog'}
                        className={`slm-products-tab-btn ${activeTab === 'catalog' ? 'active' : ''}`}
                        onClick={() => setActiveTab('catalog')}
                    >
                        <i className="bi bi-box-seam"></i>
                        <span>Catálogo</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'categories'}
                        className={`slm-products-tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
                        onClick={() => setActiveTab('categories')}
                    >
                        <i className="bi bi-tags"></i>
                        <span>Categorías y Subcategorías</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'providers'}
                        className={`slm-products-tab-btn ${activeTab === 'providers' ? 'active' : ''}`}
                        onClick={() => setActiveTab('providers')}
                    >
                        <i className="bi bi-truck"></i>
                        <span>Proveedores</span>
                    </button>
                </div>
            </div>

            {activeTab === 'categories' && (
                <CategoriesManager
                    categories={categories}
                    subcategories={subcategories}
                    onRefresh={fetchReferenceCatalogs}
                />
            )}

            {activeTab === 'providers' && (
                <ProvidersManager onProvidersChanged={fetchReferenceCatalogs} />
            )}

            {activeTab === 'catalog' && (
                <>
                    {/* KPI Statistics Cards */}
                    <div className="row row-cols-1 row-cols-sm-2 row-cols-xl-4 g-3 mb-3">
                        <div className="col">
                            <div className="slm-prod-kpi-card">
                                <div>
                                    <div className="slm-prod-kpi-label">Total de Productos</div>
                                    <div className="slm-prod-kpi-value">
                                        {stats ? formatInteger(stats.totalProducts) : '—'}
                                    </div>
                                    <div className="slm-prod-kpi-note">
                                        <i className="bi bi-info-circle text-info"></i>
                                        <span>No incluye servicios</span>
                                    </div>
                                </div>
                                <div className="slm-prod-kpi-icon bg-primary bg-opacity-10 text-primary">
                                    <i className="bi bi-boxes"></i>
                                </div>
                            </div>
                        </div>

                        <div className="col">
                            <div className="slm-prod-kpi-card">
                                <div>
                                    <div className="slm-prod-kpi-label">Valor Inventario (Renta)</div>
                                    <div className="slm-prod-kpi-value">
                                        {stats ? formatCurrency(stats.totalValueRent) : '—'}
                                    </div>
                                    <div className="slm-prod-kpi-note">
                                        <i className="bi bi-info-circle text-info"></i>
                                        <span>No incluye servicios</span>
                                    </div>
                                </div>
                                <div className="slm-prod-kpi-icon bg-success bg-opacity-10 text-success">
                                    <i className="bi bi-currency-dollar"></i>
                                </div>
                            </div>
                        </div>

                        <div className="col">
                            <div className="slm-prod-kpi-card">
                                <div>
                                    <div className="slm-prod-kpi-label">Valor Inventario (Reposición)</div>
                                    <div className="slm-prod-kpi-value">
                                        {stats ? formatCurrency(stats.totalValueReposicion) : '—'}
                                    </div>
                                    <div className="slm-prod-kpi-note">
                                        <i className="bi bi-info-circle text-info"></i>
                                        <span>No incluye servicios</span>
                                    </div>
                                </div>
                                <div className="slm-prod-kpi-icon bg-warning bg-opacity-10 text-warning">
                                    <i className="bi bi-shield-check"></i>
                                </div>
                            </div>
                        </div>

                        <div className="col">
                            <div className="slm-prod-kpi-card">
                                <div>
                                    <div className="slm-prod-kpi-label">Unidades Totales</div>
                                    <div className="slm-prod-kpi-value">
                                        {stats ? formatInteger(stats.totalUnits) : '—'}
                                    </div>
                                    <div className="slm-prod-kpi-note">
                                        <i className="bi bi-info-circle text-info"></i>
                                        <span>No incluye servicios</span>
                                    </div>
                                </div>
                                <div className="slm-prod-kpi-icon bg-info bg-opacity-10 text-info">
                                    <i className="bi bi-stack"></i>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Filter Section */}
                    <div className="filter-section mb-3">
                        <div className="slm-filter-top-row">
                            <form onSubmit={handleSearchSubmit} style={{ flex: 1, maxWidth: 440, minWidth: 260 }}>
                                <div className="slm-search-pill-container">
                                    <span className="slm-search-pill-icon">
                                        <i className="bi bi-search"></i>
                                    </span>
                                    <input
                                        type="text"
                                        className="slm-search-pill-input"
                                        placeholder="Buscar por producto, clave, categoría..."
                                        value={searchInput}
                                        onChange={(e) => setSearchInput(e.target.value)}
                                    />
                                    {searchInput && (
                                        <button
                                            type="button"
                                            className="slm-search-pill-clear-btn"
                                            title="Limpiar búsqueda"
                                            onClick={handleClearSearch}
                                        >
                                            <i className="bi bi-x-circle-fill"></i>
                                        </button>
                                    )}
                                    <button type="submit" className="slm-search-pill-btn">
                                        Buscar
                                    </button>
                                </div>
                            </form>

                            <div className="slm-filter-top-actions">
                                <button
                                    type="button"
                                    className="btn btn-primary rounded-pill px-3 shadow-sm d-flex align-items-center gap-1"
                                    onClick={handleOpenCreateProduct}
                                >
                                    <i className="bi bi-plus-lg"></i>
                                    <span>Nuevo Producto</span>
                                </button>

                                <button
                                    type="button"
                                    className="btn btn-outline-secondary rounded-pill px-3 d-flex align-items-center gap-1"
                                    onClick={handleExportCatalog}
                                    disabled={exporting}
                                >
                                    <i className="bi bi-file-earmark-spreadsheet"></i>
                                    <span>{exporting ? 'Exportando...' : 'Exportar CSV'}</span>
                                </button>
                            </div>
                        </div>

                        <div className="slm-filter-row">
                            <div className="slm-filter-label">
                                <i className="fas fa-filter text-muted"></i> Filtros:
                            </div>

                            <select
                                className="slm-pill-select"
                                value={filterCategory}
                                onChange={(e) => {
                                    setFilterCategory(e.target.value);
                                    setPageNumber(1);
                                }}
                            >
                                <option value="">Todas las categorías</option>
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.categoria}
                                    </option>
                                ))}
                            </select>

                            <select
                                className="slm-pill-select"
                                value={filterSubcategory}
                                onChange={(e) => {
                                    setFilterSubcategory(e.target.value);
                                    setPageNumber(1);
                                }}
                            >
                                <option value="">Todas las subcategorías</option>
                                {subcategories.map((sc) => (
                                    <option key={sc.id} value={sc.id}>
                                        {sc.sub_categoria}
                                    </option>
                                ))}
                            </select>

                            <select
                                className="slm-pill-select"
                                value={filterProvider}
                                onChange={(e) => {
                                    setFilterProvider(e.target.value);
                                    setPageNumber(1);
                                }}
                            >
                                <option value="">Todos los proveedores</option>
                                {providers.map((pr) => (
                                    <option key={pr.id} value={pr.id}>
                                        {pr.empresa}
                                    </option>
                                ))}
                            </select>

                            {(filterCategory || filterSubcategory || filterProvider || search) && (
                                <button
                                    type="button"
                                    className="btn btn-sm btn-link text-decoration-none"
                                    onClick={() => {
                                        setFilterCategory('');
                                        setFilterSubcategory('');
                                        setFilterProvider('');
                                        setSearchInput('');
                                        setSearch('');
                                        setPageNumber(1);
                                    }}
                                >
                                    Limpiar filtros
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Products Table */}
                    <div className="slm-table-card">
                        <div className="table-responsive">
                            <table className="table table-custom">
                                <thead>
                                    <tr>
                                        <th className="text-center" style={{ width: 68 }}>IMG</th>
                                        <th
                                            className="slm-sortable-th text-start"
                                            style={{ width: 120 }}
                                            onClick={() => handleSort('clave')}
                                        >
                                            Clave {renderSortIcon('clave')}
                                        </th>
                                        <th
                                            className="slm-sortable-th text-start"
                                            onClick={() => handleSort('producto')}
                                        >
                                            Producto {renderSortIcon('producto')}
                                        </th>
                                        <th
                                            className="slm-sortable-th text-start"
                                            style={{ width: 220 }}
                                            onClick={() => handleSort('categoria')}
                                        >
                                            Categoría / Subcategoría {renderSortIcon('categoria')}
                                        </th>
                                        <th
                                            className="slm-sortable-th text-end"
                                            style={{ width: 135 }}
                                            onClick={() => handleSort('precio_renta')}
                                        >
                                            Precio Renta {renderSortIcon('precio_renta')}
                                        </th>
                                        <th
                                            className="slm-sortable-th text-end"
                                            style={{ width: 155 }}
                                            onClick={() => handleSort('precio_reposicion')}
                                        >
                                            Precio Reposición {renderSortIcon('precio_reposicion')}
                                        </th>
                                        <th
                                            className="slm-sortable-th text-center"
                                            style={{ width: 130 }}
                                            onClick={() => handleSort('stock')}
                                        >
                                            Stock {renderSortIcon('stock')}
                                        </th>
                                        <th className="text-center" style={{ width: 120 }}>Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loading ? (
                                        <tr>
                                            <td colSpan={8} className="text-center py-5">
                                                <div className="spinner-border text-primary" role="status">
                                                    <span className="visually-hidden">Cargando...</span>
                                                </div>
                                                <div className="text-muted small mt-2">
                                                    Cargando catálogo de productos...
                                                </div>
                                            </td>
                                        </tr>
                                    ) : products.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="text-center py-5 text-muted">
                                                No se encontraron productos con los filtros seleccionados.
                                            </td>
                                        </tr>
                                    ) : (
                                        products.map((prod, rowIndex) => {
                                            const imgUrl = getProductImageUrl(prod.imagen);
                                            const stockVal = Number(prod.stock) || 0;
                                            const isDropdownOpen = openDropdownId === prod.id;
                                            const isDropup = rowIndex >= Math.max(0, products.length - 4);
                                            const catCombo = [prod.categoria, prod.sub_categoria]
                                                .filter(Boolean)
                                                .join(' / ');

                                            return (
                                                <tr key={prod.id}>
                                                    <td className="text-center align-middle">
                                                        {imgUrl ? (
                                                            <img
                                                                src={imgUrl}
                                                                alt={prod.producto || 'Producto'}
                                                                className="slm-prod-thumb"
                                                                onClick={() => setLightboxProduct(prod)}
                                                                onError={(e) => handleProductImageError(e, prod.imagen)}
                                                            />
                                                        ) : (
                                                            <div className="slm-prod-thumb-placeholder mx-auto">
                                                                <i className="bi bi-image"></i>
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="text-start align-middle">
                                                        <span className="badge bg-light text-dark border font-monospace slm-prod-code-badge">
                                                            {prod.clave || 'S/C'}
                                                        </span>
                                                    </td>
                                                    <td className="text-start align-middle">
                                                        <div className="fw-bold">{prod.producto}</div>
                                                        {prod.medidas && prod.medidas !== '0' && (
                                                            <div className="small text-muted">{prod.medidas}</div>
                                                        )}
                                                    </td>
                                                    <td className="text-start align-middle small text-muted">
                                                        {catCombo || 'Sin categoría'}
                                                    </td>
                                                    <td className="text-end align-middle fw-bold text-primary">
                                                        {formatCurrency(prod.precio_renta)}
                                                    </td>
                                                    <td className="text-end align-middle fw-semibold">
                                                        {formatCurrency(prod.precio_reposicion)}
                                                    </td>
                                                    <td className="text-center align-middle">
                                                        <span
                                                            className={`badge badge-custom ${
                                                                stockVal > 0
                                                                    ? 'bg-success-subtle text-success'
                                                                    : 'bg-danger-subtle text-danger'
                                                            }`}
                                                        >
                                                            {stockVal} uds.
                                                        </span>
                                                    </td>
                                                    <td className="text-center align-middle">
                                                        <div className="d-flex justify-content-center align-items-center gap-1 dropdown-action-container position-relative">
                                                            <button
                                                                type="button"
                                                                className="action-btn"
                                                                title="Editar producto"
                                                                onClick={() => handleOpenEditProduct(prod)}
                                                            >
                                                                <i className="bi bi-pencil"></i>
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="action-btn"
                                                                title="Ajustar stock"
                                                                onClick={() => setStockModalProduct(prod)}
                                                            >
                                                                <i className="bi bi-box-seam"></i>
                                                            </button>

                                                            <div className="position-relative">
                                                                <button
                                                                    type="button"
                                                                    className="action-btn"
                                                                    title="Más acciones"
                                                                    onClick={() =>
                                                                        setOpenDropdownId(isDropdownOpen ? null : prod.id)
                                                                    }
                                                                >
                                                                    <i className="bi bi-three-dots"></i>
                                                                </button>

                                                                {isDropdownOpen && (
                                                                    <ul
                                                                        className={`slm-table-dropdown shadow ${
                                                                            isDropup ? 'dropup' : ''
                                                                        }`}
                                                                    >
                                                                        <li>
                                                                            <button
                                                                                type="button"
                                                                                className="slm-table-dropdown-item"
                                                                                onClick={() => {
                                                                                    setOpenDropdownId(null);
                                                                                    setHistoryModalProduct(prod);
                                                                                }}
                                                                            >
                                                                                <i className="bi bi-clock-history text-muted"></i>
                                                                                Historial
                                                                            </button>
                                                                        </li>
                                                                        <li>
                                                                            <button
                                                                                type="button"
                                                                                className="slm-table-dropdown-item"
                                                                                onClick={() => {
                                                                                    setOpenDropdownId(null);
                                                                                    setProvidersModalProduct(prod);
                                                                                }}
                                                                            >
                                                                                <i className="bi bi-truck text-muted"></i>
                                                                                Proveedores
                                                                            </button>
                                                                        </li>
                                                                        <li>
                                                                            <button
                                                                                type="button"
                                                                                className="slm-table-dropdown-item"
                                                                                onClick={() => handleOpenEditProduct(prod)}
                                                                            >
                                                                                <i className="bi bi-pencil text-muted"></i>
                                                                                Editar
                                                                            </button>
                                                                        </li>
                                                                        <li>
                                                                            <button
                                                                                type="button"
                                                                                className="slm-table-dropdown-item"
                                                                                onClick={() => {
                                                                                    setOpenDropdownId(null);
                                                                                    setStockModalProduct(prod);
                                                                                }}
                                                                            >
                                                                                <i className="bi bi-box-seam text-muted"></i>
                                                                                Ajustar Stock
                                                                            </button>
                                                                        </li>
                                                                        <li>
                                                                            <button
                                                                                type="button"
                                                                                className="slm-table-dropdown-item"
                                                                                onClick={() => handleDuplicateProduct(prod)}
                                                                            >
                                                                                <i className="bi bi-files text-muted"></i>
                                                                                Duplicar
                                                                            </button>
                                                                        </li>
                                                                        <li>
                                                                            <hr className="dropdown-divider my-1" />
                                                                        </li>
                                                                        <li>
                                                                            <button
                                                                                type="button"
                                                                                className="slm-table-dropdown-item text-danger"
                                                                                onClick={() => handleDeleteProduct(prod)}
                                                                            >
                                                                                <i className="bi bi-trash text-danger"></i>
                                                                                Archivar / Eliminar
                                                                            </button>
                                                                        </li>
                                                                    </ul>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        <div className="slm-pagination-row px-3 py-3 border-top d-flex flex-wrap justify-content-between align-items-center gap-2">
                            <div className="small text-muted">
                                Mostrando <strong>{startItem}</strong> - <strong>{endItem}</strong> de{' '}
                                <strong>{formatInteger(totalCount)}</strong> productos
                            </div>

                            <div className="d-flex align-items-center gap-2">
                                <select
                                    className="slm-pill-select"
                                    style={{ width: 'auto' }}
                                    value={pageLength}
                                    onChange={(e) => {
                                        setPageLength(Number(e.target.value));
                                        setPageNumber(1);
                                    }}
                                >
                                    <option value={10}>10 / pág</option>
                                    <option value={25}>25 / pág</option>
                                    <option value={50}>50 / pág</option>
                                    <option value={100}>100 / pág</option>
                                </select>

                                <div className="btn-group btn-group-sm">
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary rounded-start-pill px-3"
                                        disabled={pageNumber <= 1}
                                        onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                                    >
                                        <i className="bi bi-chevron-left"></i> Anterior
                                    </button>
                                    <span className="btn btn-outline-secondary disabled">
                                        {pageNumber} / {totalPages}
                                    </span>
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary rounded-end-pill px-3"
                                        disabled={pageNumber >= totalPages}
                                        onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
                                    >
                                        Siguiente <i className="bi bi-chevron-right"></i>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* Modals */}
            <ProductFormModal
                isOpen={formModalOpen}
                onClose={() => setFormModalOpen(false)}
                productId={editingProductId}
                categories={categories}
                subcategories={subcategories}
                providers={providers}
                onSaved={handleRefreshAfterMutation}
            />

            <StockAdjustModal
                isOpen={Boolean(stockModalProduct)}
                onClose={() => setStockModalProduct(null)}
                product={stockModalProduct}
                onSaved={handleRefreshAfterMutation}
            />

            <ProductHistoryModal
                isOpen={Boolean(historyModalProduct)}
                onClose={() => setHistoryModalProduct(null)}
                product={historyModalProduct}
            />

            <ProductProvidersModal
                isOpen={Boolean(providersModalProduct)}
                onClose={() => setProvidersModalProduct(null)}
                product={providersModalProduct}
                providers={providers}
            />

            {/* Image Lightbox */}
            {lightboxProduct && (
                <div className="slm-modal-backdrop" onClick={() => setLightboxProduct(null)}>
                    <div className="text-center" onClick={(e) => e.stopPropagation()}>
                        <img
                            src={getProductImageUrl(lightboxProduct.imagen)}
                            alt={lightboxProduct.producto}
                            className="slm-lightbox-img"
                            onError={(e) => handleProductImageError(e, lightboxProduct.imagen)}
                        />
                        <div className="text-white fw-semibold mt-3">
                            {lightboxProduct.clave ? `[${lightboxProduct.clave}] ` : ''}
                            {lightboxProduct.producto}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
