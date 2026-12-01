import React, { useCallback, useEffect, useRef, useState } from 'react';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import UserFormModal from '../components/UserFormModal';
import UserPermissionsModal from '../components/UserPermissionsModal';
import {
    getRoleMeta,
    getUserAreasService,
    getUsersService,
    toggleUserStatusService,
    USER_ROLE_OPTIONS,
} from '../services/users.service';
import '../styles/users.css';

const getInitials = (name) => {
    const parts = String(name || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export default function UsersPage() {
    const [users, setUsers] = useState([]);
    const [areas, setAreas] = useState([]);
    const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0, admins: 0 });
    const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
    const [loading, setLoading] = useState(false);

    // Filters
    const [searchInput, setSearchInput] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('1');
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(15);

    // Modals
    const [formModal, setFormModal] = useState({ open: false, user: null });
    const [permModalUser, setPermModalUser] = useState(null);

    const searchInputRef = useRef(null);

    // Debounce search input
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
            setPage(1);
        }, 280);
        return () => clearTimeout(timer);
    }, [searchInput]);

    // Load areas once
    useEffect(() => {
        let active = true;
        const loadAreas = async () => {
            try {
                const res = await getUserAreasService();
                if (active) {
                    setAreas(res?.data?.areas || []);
                }
            } catch (err) {
                console.error('Error cargando áreas:', err);
            }
        };
        loadAreas();
        return () => {
            active = false;
        };
    }, []);

    const loadUsers = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getUsersService({
                search: debouncedSearch || undefined,
                tipo_usuario: roleFilter || undefined,
                status: statusFilter,
                page,
                limit,
            });
            const payload = res?.data || {};
            setUsers(payload.users || []);
            if (payload.summary) {
                setSummary(payload.summary);
            }
            if (payload.pagination) {
                setPagination(payload.pagination);
            }
        } catch (err) {
            console.error('Error cargando usuarios:', err);
            const msg = err?.response?.data?.message || 'Error al consultar el personal';
            showToast(msg, 'error');
        } finally {
            setLoading(false);
        }
    }, [debouncedSearch, roleFilter, statusFilter, page, limit]);

    useEffect(() => {
        loadUsers();
    }, [loadUsers]);

    // Keyboard shortcuts (F1: Nuevo, F3: Buscar) matching legacy view
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (formModal.open || permModalUser) return;
            if (e.key === 'F1') {
                e.preventDefault();
                setFormModal({ open: true, user: null });
            } else if (e.key === 'F3') {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [formModal.open, permModalUser]);

    const handleToggleStatus = async (user) => {
        const isActive = Number(user.status) === 1;
        const result = await showConfirm({
            title: isActive ? '¿Desactivar personal?' : '¿Reactivar personal?',
            text: isActive
                ? `${user.name} (${user.email}) dejará de aparecer como personal activo y no podrá acceder al sistema.`
                : `${user.name} (${user.email}) volverá a estar activo en el sistema.`,
            confirmButtonText: isActive ? 'Sí, desactivar' : 'Sí, reactivar',
            cancelButtonText: 'Cancelar',
            icon: isActive ? 'warning' : 'question',
        });

        if (!result.isConfirmed) return;

        try {
            await toggleUserStatusService(user.id, isActive ? 0 : 1);
            showToast(
                isActive ? 'Personal desactivado con éxito' : 'Personal reactivado con éxito',
                'success'
            );
            loadUsers();
        } catch (err) {
            const msg = err?.response?.data?.message || 'Error al actualizar el estatus del usuario';
            showToast(msg, 'error');
        }
    };

    const startItem = pagination.total > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0;
    const endItem =
        pagination.total > 0 ? Math.min(pagination.page * pagination.limit, pagination.total) : 0;

    return (
        <div style={{ width: '100%' }}>
            {/* Header */}
            <div className="usr-page-header">
                <div>
                    <h4 className="usr-page-title">
                        <i className="bi bi-people-fill text-primary"></i>
                        <span>Personal</span>
                    </h4>
                    <p className="usr-page-subtitle">
                        Gestión de usuarios, roles, áreas de trabajo y permisos del sistema.
                    </p>
                </div>

                <button
                    type="button"
                    className="btn btn-primary btn-sm rounded-pill px-4 shadow-sm"
                    onClick={() => setFormModal({ open: true, user: null })}
                >
                    <i className="bi bi-person-plus-fill me-2"></i>
                    Nuevo Personal
                </button>
            </div>

            {/* KPI Cards */}
            <div className="usr-kpi-grid">
                <div className="usr-kpi-card">
                    <div className="usr-kpi-icon total">
                        <i className="bi bi-people"></i>
                    </div>
                    <div>
                        <div className="usr-kpi-label">Total Personal</div>
                        <div className="usr-kpi-value">{summary.total}</div>
                    </div>
                </div>

                <div className="usr-kpi-card">
                    <div className="usr-kpi-icon active">
                        <i className="bi bi-person-check"></i>
                    </div>
                    <div>
                        <div className="usr-kpi-label">Activos</div>
                        <div className="usr-kpi-value">{summary.active}</div>
                    </div>
                </div>

                <div className="usr-kpi-card">
                    <div className="usr-kpi-icon inactive">
                        <i className="bi bi-person-slash"></i>
                    </div>
                    <div>
                        <div className="usr-kpi-label">Inactivos</div>
                        <div className="usr-kpi-value">{summary.inactive}</div>
                    </div>
                </div>

                <div className="usr-kpi-card">
                    <div className="usr-kpi-icon admins">
                        <i className="bi bi-shield-check"></i>
                    </div>
                    <div>
                        <div className="usr-kpi-label">Master / Admin</div>
                        <div className="usr-kpi-value">{summary.admins}</div>
                    </div>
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
                                ref={searchInputRef}
                                type="text"
                                className="slm-search-pill-input"
                                placeholder="Buscar por nombre, correo o área…"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    className="slm-search-pill-clear-btn"
                                    title="Limpiar búsqueda"
                                    onClick={() => setSearchInput('')}
                                >
                                    <i className="bi bi-x-circle-fill"></i>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Role & Status Filters */}
                    <div className="d-flex flex-wrap align-items-center gap-2">
                        <select
                            className="slm-pill-select"
                            value={roleFilter}
                            onChange={(e) => {
                                setRoleFilter(e.target.value);
                                setPage(1);
                            }}
                            aria-label="Filtrar por rol"
                        >
                            <option value="">Todos los roles</option>
                            {USER_ROLE_OPTIONS.map((r) => (
                                <option key={r.value} value={String(r.value)}>
                                    {r.label}
                                </option>
                            ))}
                        </select>

                        <select
                            className="slm-pill-select"
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setPage(1);
                            }}
                            aria-label="Filtrar por estatus"
                        >
                            <option value="1">Activos</option>
                            <option value="0">Inactivos</option>
                            <option value="all">Todos</option>
                        </select>

                        <div className="usr-shortcuts-hint d-none d-xl-flex ms-2">
                            <span>
                                <kbd>F1</kbd> Nuevo
                            </span>
                            <span>
                                <kbd>F3</kbd> Buscar
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Table Card */}
            <div className="slm-table-card">
                <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0 table-custom">
                        <thead>
                            <tr>
                                <th>Usuario</th>
                                <th>Correo Electrónico</th>
                                <th>Rol / Tipo Usuario</th>
                                <th>Área de Trabajo</th>
                                <th className="text-center">Permisos</th>
                                <th className="text-center">Estatus</th>
                                <th className="text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="text-center py-5 text-muted">
                                        <span className="spinner-border spinner-border-sm me-2"></span>
                                        Cargando personal…
                                    </td>
                                </tr>
                            ) : users.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="text-center py-5 text-muted">
                                        <i className="bi bi-people fs-2 d-block mb-2"></i>
                                        No se encontraron usuarios con los filtros seleccionados.
                                    </td>
                                </tr>
                            ) : (
                                users.map((u) => {
                                    const roleMeta = getRoleMeta(u.tipo_usuario);
                                    const isActive = Number(u.status) === 1;
                                    return (
                                        <tr key={u.id}>
                                            <td>
                                                <div className="d-flex align-items-center gap-2">
                                                    <span
                                                        className={`usr-avatar ${
                                                            isActive ? '' : 'inactive'
                                                        }`}
                                                    >
                                                        {getInitials(u.name)}
                                                    </span>
                                                    <div>
                                                        <div className="usr-name">{u.name}</div>
                                                        <small className="text-muted">ID #{u.id}</small>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="usr-email">{u.email}</span>
                                            </td>
                                            <td>
                                                <span
                                                    className={`badge-custom usr-role-badge ${roleMeta.badgeClass}`}
                                                >
                                                    {roleMeta.label}
                                                </span>
                                            </td>
                                            <td>
                                                {u.areaName ? (
                                                    <span className="fw-medium">{u.areaName}</span>
                                                ) : (
                                                    <span className="text-muted small">
                                                        Sin especificar
                                                    </span>
                                                )}
                                            </td>
                                            <td className="text-center">
                                                <button
                                                    type="button"
                                                    className="usr-perm-btn"
                                                    title="Gestionar permisos"
                                                    onClick={() => setPermModalUser(u)}
                                                >
                                                    <i className="bi bi-shield-lock text-primary"></i>
                                                    <span>{u.permissionsCount}</span>
                                                </button>
                                            </td>
                                            <td className="text-center">
                                                <span
                                                    className={`usr-status-pill ${
                                                        isActive ? 'active' : 'inactive'
                                                    }`}
                                                >
                                                    <span className="usr-status-dot"></span>
                                                    {isActive ? 'Activo' : 'Inactivo'}
                                                </span>
                                            </td>
                                            <td className="text-end">
                                                <div className="usr-actions-group">
                                                    <button
                                                        type="button"
                                                        className="usr-icon-btn"
                                                        title="Editar personal"
                                                        onClick={() =>
                                                            setFormModal({ open: true, user: u })
                                                        }
                                                    >
                                                        <i className="bi bi-pencil"></i>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="usr-icon-btn perm"
                                                        title="Permisos"
                                                        onClick={() => setPermModalUser(u)}
                                                    >
                                                        <i className="bi bi-shield-lock"></i>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className={`usr-icon-btn ${
                                                            isActive ? 'danger' : 'success'
                                                        }`}
                                                        title={
                                                            isActive
                                                                ? 'Desactivar usuario'
                                                                : 'Reactivar usuario'
                                                        }
                                                        onClick={() => handleToggleStatus(u)}
                                                    >
                                                        <i
                                                            className={`bi ${
                                                                isActive
                                                                    ? 'bi-person-x'
                                                                    : 'bi-person-check'
                                                            }`}
                                                        ></i>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Row */}
                {pagination.total > 0 && (
                    <div className="slm-pagination-row px-3 py-2">
                        <div className="d-flex align-items-center gap-2 small text-muted">
                            <span>
                                Mostrando {startItem} - {endItem} de {pagination.total}
                            </span>
                            <select
                                className="slm-pill-select"
                                value={limit}
                                onChange={(e) => {
                                    setLimit(Number(e.target.value));
                                    setPage(1);
                                }}
                            >
                                <option value={10}>10 / pág</option>
                                <option value={15}>15 / pág</option>
                                <option value={25}>25 / pág</option>
                                <option value={50}>50 / pág</option>
                            </select>
                        </div>

                        <div className="d-flex align-items-center gap-1">
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                disabled={pagination.page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                            >
                                <i className="bi bi-chevron-left"></i>
                            </button>
                            <span className="px-2 small">
                                Página {pagination.page} de {pagination.totalPages}
                            </span>
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                disabled={pagination.page >= pagination.totalPages}
                                onClick={() =>
                                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                                }
                            >
                                <i className="bi bi-chevron-right"></i>
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Create / Edit Modal */}
            {formModal.open && (
                <UserFormModal
                    user={formModal.user}
                    areas={areas}
                    onClose={() => setFormModal({ open: false, user: null })}
                    onSaved={() => {
                        setFormModal({ open: false, user: null });
                        loadUsers();
                    }}
                />
            )}

            {/* Permissions Modal */}
            {permModalUser && (
                <UserPermissionsModal
                    user={permModalUser}
                    onClose={() => setPermModalUser(null)}
                    onSaved={() => {
                        setPermModalUser(null);
                        loadUsers();
                    }}
                />
            )}
        </div>
    );
}
