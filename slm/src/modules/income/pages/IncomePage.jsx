import React, { useCallback, useEffect, useState } from 'react';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import { useAuth } from '../../auth/hooks/useAuth';
import EvidencePreviewModal from '../components/EvidencePreviewModal';
import IncomeDetailModal from '../components/IncomeDetailModal';
import IncomeFormModal from '../components/IncomeFormModal';
import {
    authorizeIncomeService,
    deleteIncomeService,
    exportIncomesCsvService,
    FORMA_PAGO_OPTIONS,
    formatCurrencyMXN,
    formatDateShortES,
    getIncomeEvidenceUrl,
    getIncomesService,
    INCOME_STATUS_OPTIONS,
    INCOME_TYPE_OPTIONS,
    isPdfEvidence,
    rejectIncomeService,
} from '../services/income.service';
import '../styles/income.css';

const getStatusBadgeMeta = (status) => {
    const num = Number(status);
    if (num === 2) return { label: 'Aprobado', className: 'inc-badge-approved', icon: 'bi-check-circle-fill' };
    if (num === 0) return { label: 'Rechazado', className: 'inc-badge-rejected', icon: 'bi-x-circle-fill' };
    return { label: 'En espera', className: 'inc-badge-pending', icon: 'bi-clock-fill' };
};

const getTypeBadgeMeta = (tipo) => {
    switch (tipo) {
        case 'Deposito':
            return { label: 'Depósito', className: 'inc-badge-deposito' };
        case 'Devolucion':
            return { label: 'Depósito devuelto', className: 'inc-badge-devolucion' };
        case 'Deuda':
            return { label: 'Deuda / Pérdida', className: 'inc-badge-deuda' };
        case 'Abono':
        default:
            return { label: 'Anticipo', className: 'inc-badge-abono' };
    }
};

function EvidenceCell({ item, onPreview }) {
    const [failed, setFailed] = useState(false);
    const url = getIncomeEvidenceUrl(item);

    if (!url || failed) {
        return (
            <span className="inc-evidence-empty" title="Sin comprobante">
                <i className="bi bi-image"></i>
            </span>
        );
    }

    if (isPdfEvidence(item.comprobante)) {
        return (
            <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inc-pdf-btn"
                title={`Ver PDF: ${item.comprobante}`}
                onClick={(e) => e.stopPropagation()}
            >
                <i className="bi bi-file-earmark-pdf-fill"></i>
            </a>
        );
    }

    return (
        <img
            src={url}
            alt={`Comprobante 00${item.id}`}
            loading="lazy"
            className="inc-evidence-thumb"
            title="Clic para ampliar comprobante"
            onError={() => setFailed(true)}
            onClick={(e) => {
                e.stopPropagation();
                onPreview(item);
            }}
        />
    );
}

export default function IncomePage() {
    const { user } = useAuth();
    const userRole = Number(user?.tipo_usuario ?? user?.role ?? 0);
    const canManage = userRole === 1 || userRole === 2; // MASTER, ADMIN
    const canCreate = userRole === 1 || userRole === 2 || userRole === 3; // MASTER, ADMIN, SALES

    // Data & pagination
    const [items, setItems] = useState([]);
    const [summary, setSummary] = useState({
        total_records: 0,
        total_importe_real: 0,
        total_importe: 0,
        total_aprobado: 0,
        count_aprobado: 0,
        total_pendiente: 0,
        count_pendiente: 0,
        total_rechazado: 0,
        count_rechazado: 0,
    });
    const [pagination, setPagination] = useState({
        total: 0,
        current_page: 1,
        per_page: 10,
        total_pages: 1,
    });
    const [loading, setLoading] = useState(false);
    const [exporting, setExporting] = useState(false);

    // Filters
    const [searchInput, setSearchInput] = useState('');
    const [appliedSearch, setAppliedSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterTipo, setFilterTipo] = useState('');
    const [filterFormaPago, setFilterFormaPago] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [dateField, setDateField] = useState('created_at');
    const [orderBy, setOrderBy] = useState('DESC');
    const [pageNumber, setPageNumber] = useState(1);
    const [pageLength, setPageLength] = useState(10);

    // Selection & Modals
    const [selectedItem, setSelectedItem] = useState(null);
    const [formModal, setFormModal] = useState({ open: false, editingItem: null });
    const [detailIncomeId, setDetailIncomeId] = useState(null);
    const [previewItem, setPreviewItem] = useState(null);

    const buildQueryParams = useCallback(
        (overridePage) => {
            const params = {
                pageNumber: overridePage ?? pageNumber,
                pageLength,
                orderBy,
                dateField,
            };
            if (appliedSearch.trim()) params.search = appliedSearch.trim();
            if (filterStatus) params.status = filterStatus;
            if (filterTipo) params.tipoIngreso = filterTipo;
            if (filterFormaPago !== '') params.formaPago = filterFormaPago;
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;
            return params;
        },
        [
            pageNumber,
            pageLength,
            orderBy,
            dateField,
            appliedSearch,
            filterStatus,
            filterTipo,
            filterFormaPago,
            startDate,
            endDate,
        ]
    );

    const loadIncomes = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getIncomesService(buildQueryParams());
            const payload = res?.data || {};
            setItems(payload.items || []);
            if (payload.summary) setSummary(payload.summary);
            if (payload.pagination) setPagination(payload.pagination);
            setSelectedItem(null);
        } catch (err) {
            console.error('Error cargando ingresos:', err);
            showToast(
                err?.response?.data?.message || 'Error al cargar el listado de ingresos',
                'error'
            );
        } finally {
            setLoading(false);
        }
    }, [buildQueryParams]);

    useEffect(() => {
        loadIncomes();
    }, [loadIncomes]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setPageNumber(1);
        setAppliedSearch(searchInput);
    };

    const handleClearFilters = () => {
        setSearchInput('');
        setAppliedSearch('');
        setFilterStatus('');
        setFilterTipo('');
        setFilterFormaPago('');
        setStartDate('');
        setEndDate('');
        setDateField('created_at');
        setOrderBy('DESC');
        setPageNumber(1);
    };

    const handleExportCsv = async () => {
        setExporting(true);
        try {
            await exportIncomesCsvService(buildQueryParams(1));
            showToast('Archivo CSV exportado correctamente', 'success');
        } catch (err) {
            console.error('Error exportando CSV:', err);
            showToast('Error al exportar ingresos a CSV', 'error');
        } finally {
            setExporting(false);
        }
    };

    const handleAuthorize = async (item) => {
        if (!item) {
            showToast('Selecciona un ingreso primero', 'warning');
            return;
        }
        const confirm = await showConfirm({
            title: 'Autorizar ingreso',
            text: `¿Autorizar el ingreso folio 00${item.id} del evento #00${item.evento_id} por ${formatCurrencyMXN(
                item.importe
            )}?`,
            confirmButtonText: 'Sí, autorizar',
            icon: 'question',
        });
        if (!confirm.isConfirmed) return;

        try {
            const res = await authorizeIncomeService(item.id);
            showToast(res?.message || 'Ingreso autorizado con éxito', 'success');
            if (detailIncomeId === item.id) setDetailIncomeId(null);
            loadIncomes();
        } catch (err) {
            showToast(
                err?.response?.data?.message || 'Error al autorizar el ingreso',
                'error'
            );
        }
    };

    const handleReject = async (item) => {
        if (!item) {
            showToast('Selecciona un ingreso primero', 'warning');
            return;
        }
        const confirm = await showConfirm({
            title: 'Rechazar ingreso',
            text: `¿Rechazar el ingreso folio 00${item.id} del evento #00${item.evento_id} por ${formatCurrencyMXN(
                item.importe
            )}?`,
            confirmButtonText: 'Sí, rechazar',
            icon: 'warning',
        });
        if (!confirm.isConfirmed) return;

        try {
            const res = await rejectIncomeService(item.id);
            showToast(res?.message || 'Ingreso rechazado con éxito', 'success');
            if (detailIncomeId === item.id) setDetailIncomeId(null);
            loadIncomes();
        } catch (err) {
            showToast(
                err?.response?.data?.message || 'Error al rechazar el ingreso',
                'error'
            );
        }
    };

    const handleDelete = async (item) => {
        if (!item) {
            showToast('Selecciona un ingreso primero', 'warning');
            return;
        }
        if (Number(item.status) === 2) {
            showToast('No se puede eliminar un ingreso autorizado', 'warning');
            return;
        }
        const confirm = await showConfirm({
            title: 'Eliminar ingreso',
            text: `¿Estás seguro de eliminar el ingreso folio 00${item.id} del evento #00${item.evento_id} por ${formatCurrencyMXN(
                item.importe
            )}? Esta acción no se puede deshacer.`,
            confirmButtonText: 'Sí, eliminar',
            icon: 'warning',
        });
        if (!confirm.isConfirmed) return;

        try {
            const res = await deleteIncomeService(item.id);
            showToast(res?.message || 'Ingreso eliminado con éxito', 'success');
            if (detailIncomeId === item.id) setDetailIncomeId(null);
            loadIncomes();
        } catch (err) {
            showToast(
                err?.response?.data?.message || 'Error al eliminar el ingreso',
                'error'
            );
        }
    };

    const hasActiveFilters = Boolean(
        appliedSearch ||
            filterStatus ||
            filterTipo ||
            filterFormaPago !== '' ||
            startDate ||
            endDate
    );

    const startRecord =
        pagination.total > 0 ? (pagination.current_page - 1) * pagination.per_page + 1 : 0;
    const endRecord =
        pagination.total > 0
            ? Math.min(pagination.current_page * pagination.per_page, pagination.total)
            : 0;

    return (
        <div className="container-fluid py-2">
            {/* Page Header */}
            <div className="inc-page-header">
                <div>
                    <h2 className="inc-page-title">
                        <i className="bi bi-cash-coin text-primary"></i>
                        Ingresos
                    </h2>
                    <p className="inc-page-subtitle">
                        Gestión, validación y control de pagos recibidos
                    </p>
                </div>

                <div className="inc-header-actions">
                    <button
                        type="button"
                        className="btn btn-outline-success rounded-pill px-3 btn-sm"
                        onClick={handleExportCsv}
                        disabled={exporting || pagination.total === 0}
                    >
                        <i className="bi bi-filetype-csv me-1"></i>
                        {exporting ? 'Exportando...' : 'Exportar CSV'}
                    </button>

                    {canCreate && (
                        <button
                            type="button"
                            className="btn btn-primary rounded-pill px-3 btn-sm"
                            onClick={() => setFormModal({ open: true, editingItem: null })}
                        >
                            <i className="bi bi-plus-lg me-1"></i>
                            Nuevo Ingreso
                        </button>
                    )}

                    {canManage && selectedItem && (
                        <>
                            <button
                                type="button"
                                className="btn btn-success rounded-pill px-3 btn-sm"
                                onClick={() => handleAuthorize(selectedItem)}
                                disabled={Number(selectedItem.status) === 2}
                            >
                                <i className="bi bi-check-lg me-1"></i>
                                Autorizar
                            </button>
                            <button
                                type="button"
                                className="btn btn-outline-warning rounded-pill px-3 btn-sm"
                                onClick={() => handleReject(selectedItem)}
                                disabled={Number(selectedItem.status) === 0}
                            >
                                <i className="bi bi-x-lg me-1"></i>
                                Rechazar
                            </button>
                            <button
                                type="button"
                                className="btn btn-outline-danger rounded-pill px-3 btn-sm"
                                onClick={() => handleDelete(selectedItem)}
                                disabled={Number(selectedItem.status) === 2}
                            >
                                <i className="bi bi-trash me-1"></i>
                                Eliminar
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="inc-kpi-grid">
                <div className="inc-kpi-card">
                    <div className="inc-kpi-icon primary">
                        <i className="bi bi-wallet2"></i>
                    </div>
                    <div className="inc-kpi-body">
                        <div className="inc-kpi-label">Total Ingresado</div>
                        <div className="inc-kpi-value">
                            {formatCurrencyMXN(summary.total_importe_real)}
                        </div>
                        <div className="inc-kpi-meta">
                            {summary.total_records.toLocaleString('es-MX')} registros
                        </div>
                    </div>
                </div>

                <div className="inc-kpi-card">
                    <div className="inc-kpi-icon success">
                        <i className="bi bi-check-circle"></i>
                    </div>
                    <div className="inc-kpi-body">
                        <div className="inc-kpi-label">Aprobados</div>
                        <div className="inc-kpi-value">
                            {formatCurrencyMXN(summary.total_aprobado)}
                        </div>
                        <div className="inc-kpi-meta">
                            {summary.count_aprobado.toLocaleString('es-MX')} autorizados
                        </div>
                    </div>
                </div>

                <div className="inc-kpi-card">
                    <div className="inc-kpi-icon warning">
                        <i className="bi bi-hourglass-split"></i>
                    </div>
                    <div className="inc-kpi-body">
                        <div className="inc-kpi-label">En Espera</div>
                        <div className="inc-kpi-value">
                            {formatCurrencyMXN(summary.total_pendiente)}
                        </div>
                        <div className="inc-kpi-meta">
                            {summary.count_pendiente.toLocaleString('es-MX')} por revisar
                        </div>
                    </div>
                </div>

                <div className="inc-kpi-card">
                    <div className="inc-kpi-icon danger">
                        <i className="bi bi-x-octagon"></i>
                    </div>
                    <div className="inc-kpi-body">
                        <div className="inc-kpi-label">Rechazados</div>
                        <div className="inc-kpi-value">
                            {formatCurrencyMXN(summary.total_rechazado)}
                        </div>
                        <div className="inc-kpi-meta">
                            {summary.count_rechazado.toLocaleString('es-MX')} rechazados
                        </div>
                    </div>
                </div>
            </div>

            {/* Filter Section */}
            <div className="filter-section">
                <div className="row g-3 align-items-center mb-3">
                    <div className="col-lg-5 col-md-6">
                        <form onSubmit={handleSearchSubmit}>
                            <div className="slm-search-pill-container">
                                <span className="slm-search-pill-icon">
                                    <i className="bi bi-search"></i>
                                </span>
                                <input
                                    type="text"
                                    className="slm-search-pill-input"
                                    placeholder="Buscar por folio, #evento, cliente, concepto, factura..."
                                    value={searchInput}
                                    onChange={(e) => setSearchInput(e.target.value)}
                                />
                                {searchInput && (
                                    <button
                                        type="button"
                                        className="slm-search-pill-clear-btn"
                                        onClick={() => {
                                            setSearchInput('');
                                            setAppliedSearch('');
                                            setPageNumber(1);
                                        }}
                                        aria-label="Limpiar búsqueda"
                                    >
                                        <i className="bi bi-x"></i>
                                    </button>
                                )}
                                <button type="submit" className="slm-search-pill-btn">
                                    Buscar
                                </button>
                            </div>
                        </form>
                    </div>

                    <div className="col-lg-7 col-md-6 d-flex flex-wrap justify-content-md-end align-items-center gap-2">
                        <span className="text-muted small fw-bold">ORDENAR:</span>
                        <select
                            className="slm-pill-select"
                            value={orderBy}
                            onChange={(e) => {
                                setOrderBy(e.target.value);
                                setPageNumber(1);
                            }}
                        >
                            <option value="DESC">Más recientes</option>
                            <option value="ASC">Más antiguos</option>
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                className="btn btn-outline-secondary rounded-pill btn-sm px-3"
                                onClick={handleClearFilters}
                            >
                                <i className="bi bi-eraser me-1"></i>
                                Limpiar filtros
                            </button>
                        )}
                    </div>
                </div>

                {/* Dropdown & Date Filters */}
                <div className="d-flex flex-wrap align-items-center gap-2">
                    <span className="text-muted small fw-bold me-1">
                        <i className="bi bi-funnel me-1"></i>Filtros:
                    </span>

                    <select
                        className="slm-pill-select"
                        value={filterStatus}
                        onChange={(e) => {
                            setFilterStatus(e.target.value);
                            setPageNumber(1);
                        }}
                    >
                        {INCOME_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>

                    <select
                        className="slm-pill-select"
                        value={filterTipo}
                        onChange={(e) => {
                            setFilterTipo(e.target.value);
                            setPageNumber(1);
                        }}
                    >
                        {INCOME_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>

                    <select
                        className="slm-pill-select"
                        value={filterFormaPago}
                        onChange={(e) => {
                            setFilterFormaPago(e.target.value);
                            setPageNumber(1);
                        }}
                    >
                        {FORMA_PAGO_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                                {opt.label}
                            </option>
                        ))}
                    </select>

                    <select
                        className="slm-pill-select"
                        value={dateField}
                        onChange={(e) => {
                            setDateField(e.target.value);
                            setPageNumber(1);
                        }}
                        title="Campo de fecha para el filtro"
                    >
                        <option value="created_at">Fecha registro</option>
                        <option value="fecha">Fecha pago</option>
                    </select>

                    <input
                        type="date"
                        className="inc-date-input"
                        value={startDate}
                        onChange={(e) => {
                            setStartDate(e.target.value);
                            setPageNumber(1);
                        }}
                        title="Fecha inicial"
                    />
                    <span className="text-muted small">a</span>
                    <input
                        type="date"
                        className="inc-date-input"
                        value={endDate}
                        onChange={(e) => {
                            setEndDate(e.target.value);
                            setPageNumber(1);
                        }}
                        title="Fecha final"
                    />
                </div>
            </div>

            {/* Table Card */}
            <div className="slm-table-card">
                <div className="table-responsive">
                    <table className="table table-custom align-middle mb-0">
                        <thead>
                            <tr>
                                <th>Folio</th>
                                <th>Evento</th>
                                <th>Estatus</th>
                                <th>Fecha</th>
                                <th>Tipo</th>
                                <th className="text-end">Importe</th>
                                <th className="text-end">Saldo Ocupado</th>
                                <th>Método</th>
                                <th className="text-center">Comprobante</th>
                                <th>Concepto</th>
                                <th>Cliente</th>
                                <th>Table Solver</th>
                                <th className="text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={13} className="text-center py-5">
                                        <div className="spinner-border text-primary" role="status"></div>
                                        <div className="text-muted small mt-2">Cargando ingresos...</div>
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={13} className="text-center py-5 text-muted">
                                        <i className="bi bi-inbox fs-2 d-block mb-2 opacity-50"></i>
                                        No se encontraron ingresos con los filtros seleccionados.
                                    </td>
                                </tr>
                            ) : (
                                items.map((item) => {
                                    const statusMeta = getStatusBadgeMeta(item.status);
                                    const typeMeta = getTypeBadgeMeta(item.tipo_ingreso);
                                    const isSelected = selectedItem?.id === item.id;

                                    return (
                                        <tr
                                            key={item.id}
                                            className={`inc-row-selectable ${
                                                isSelected ? 'inc-row-selected' : ''
                                            }`}
                                            onClick={() =>
                                                setSelectedItem(isSelected ? null : item)
                                            }
                                        >
                                            <td className="fw-bold text-nowrap">00{item.id}</td>
                                            <td className="text-nowrap">
                                                <span className="text-primary fw-bold">
                                                    #00{item.evento_id}
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`inc-badge ${statusMeta.className}`}>
                                                    <i className={`bi ${statusMeta.icon}`}></i>
                                                    {statusMeta.label}
                                                </span>
                                            </td>
                                            <td className="text-nowrap small">
                                                {formatDateShortES(item.fecha)}
                                            </td>
                                            <td>
                                                <span className={`inc-badge ${typeMeta.className}`}>
                                                    {typeMeta.label}
                                                </span>
                                            </td>
                                            <td className="text-end fw-bold text-nowrap">
                                                {formatCurrencyMXN(item.importe_real)}
                                            </td>
                                            <td className="text-end fw-semibold text-nowrap">
                                                {formatCurrencyMXN(item.importe)}
                                            </td>
                                            <td className="small text-nowrap">
                                                {item.forma_pago_label}
                                            </td>
                                            <td className="text-center">
                                                <EvidenceCell
                                                    item={item}
                                                    onPreview={setPreviewItem}
                                                />
                                            </td>
                                            <td className="small" style={{ maxWidth: 190 }}>
                                                <div
                                                    className="text-truncate"
                                                    title={item.concepto || '-'}
                                                >
                                                    {item.concepto || '-'}
                                                </div>
                                            </td>
                                            <td className="small" style={{ maxWidth: 200 }}>
                                                <div className="fw-semibold text-truncate" title={item.cliente || ''}>
                                                    {item.cliente || '-'}
                                                </div>
                                                {item.empresa && (
                                                    <div
                                                        className="text-muted text-truncate"
                                                        style={{ fontSize: '0.75rem' }}
                                                        title={item.empresa}
                                                    >
                                                        {item.empresa}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="small text-nowrap">
                                                {item.agente || '-'}
                                            </td>
                                            <td
                                                className="text-end text-nowrap"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <div className="inc-action-group">
                                                    <button
                                                        type="button"
                                                        className="inc-icon-btn"
                                                        title="Ver detalle e historial"
                                                        onClick={() => setDetailIncomeId(item.id)}
                                                    >
                                                        <i className="bi bi-eye"></i>
                                                    </button>

                                                    {canManage && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="inc-icon-btn approve"
                                                                title="Autorizar ingreso"
                                                                disabled={Number(item.status) === 2}
                                                                onClick={() => handleAuthorize(item)}
                                                            >
                                                                <i className="bi bi-check-lg"></i>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="inc-icon-btn reject"
                                                                title="Rechazar ingreso"
                                                                disabled={Number(item.status) === 0}
                                                                onClick={() => handleReject(item)}
                                                            >
                                                                <i className="bi bi-x-lg"></i>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="inc-icon-btn"
                                                                title="Editar ingreso"
                                                                onClick={() =>
                                                                    setFormModal({
                                                                        open: true,
                                                                        editingItem: item,
                                                                    })
                                                                }
                                                            >
                                                                <i className="bi bi-pencil"></i>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="inc-icon-btn danger"
                                                                title={
                                                                    Number(item.status) === 2
                                                                        ? 'No se puede eliminar un ingreso autorizado'
                                                                        : 'Eliminar ingreso'
                                                                }
                                                                disabled={Number(item.status) === 2}
                                                                onClick={() => handleDelete(item)}
                                                            >
                                                                <i className="bi bi-trash"></i>
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Pagination Row */}
            <div className="slm-pagination-row mt-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div className="d-flex align-items-center gap-2">
                    <button
                        type="button"
                        className="btn btn-outline-secondary rounded-pill btn-sm px-3"
                        disabled={pageNumber <= 1 || loading}
                        onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                    >
                        <i className="bi bi-chevron-left me-1"></i>
                        Anterior
                    </button>
                    <button
                        type="button"
                        className="btn btn-outline-secondary rounded-pill btn-sm px-3"
                        disabled={pageNumber >= pagination.total_pages || loading}
                        onClick={() =>
                            setPageNumber((p) => Math.min(pagination.total_pages, p + 1))
                        }
                    >
                        Siguiente
                        <i className="bi bi-chevron-right ms-1"></i>
                    </button>
                </div>

                <div className="text-muted small fw-semibold">
                    Mostrando {startRecord} a {endRecord} de{' '}
                    {pagination.total.toLocaleString('es-MX')} registros — Página{' '}
                    {pagination.current_page} / {pagination.total_pages}
                </div>

                <div className="d-flex align-items-center gap-2">
                    <span className="text-muted small">Mostrar:</span>
                    <select
                        className="slm-pill-select"
                        value={pageLength}
                        onChange={(e) => {
                            setPageLength(Number(e.target.value));
                            setPageNumber(1);
                        }}
                    >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                    </select>
                </div>
            </div>

            {/* Modals */}
            <IncomeFormModal
                open={formModal.open}
                editingItem={formModal.editingItem}
                onClose={() => setFormModal({ open: false, editingItem: null })}
                onSaved={loadIncomes}
            />

            <IncomeDetailModal
                incomeId={detailIncomeId}
                canManage={canManage}
                onClose={() => setDetailIncomeId(null)}
                onAuthorize={handleAuthorize}
                onReject={handleReject}
                onEdit={(item) => {
                    setDetailIncomeId(null);
                    setFormModal({ open: true, editingItem: item });
                }}
                onDelete={handleDelete}
                onPreviewEvidence={setPreviewItem}
            />

            <EvidencePreviewModal
                item={previewItem}
                onClose={() => setPreviewItem(null)}
            />
        </div>
    );
}
