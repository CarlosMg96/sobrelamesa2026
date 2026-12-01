import React, { useEffect, useMemo, useState } from 'react';
import { showToast } from '../../../shared/utils/alerts';
import {
    getUserPermissionsService,
    syncUserPermissionsService,
} from '../services/users.service';

export default function UserPermissionsModal({ user, onClose, onSaved }) {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [permissions, setPermissions] = useState([]);
    const [filterText, setFilterText] = useState('');
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!user) return;
        let active = true;

        const loadPermissions = async () => {
            setLoading(true);
            setError(null);
            try {
                const res = await getUserPermissionsService(user.id);
                if (!active) return;
                setPermissions(res?.data?.permissions || []);
            } catch (err) {
                if (!active) return;
                setError('No se pudieron cargar los permisos del usuario.');
            } finally {
                if (active) setLoading(false);
            }
        };

        loadPermissions();
        return () => {
            active = false;
        };
    }, [user]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !saving) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose, saving]);

    const filteredPermissions = useMemo(() => {
        const q = filterText.trim().toLowerCase();
        if (!q) return permissions;
        return permissions.filter((p) => String(p.name || '').toLowerCase().includes(q));
    }, [permissions, filterText]);

    const grantedCount = useMemo(
        () => permissions.filter((p) => p.granted).length,
        [permissions]
    );

    const allSelected = permissions.length > 0 && grantedCount === permissions.length;

    const handleToggleAll = (checked) => {
        setPermissions((prev) => prev.map((p) => ({ ...p, granted: checked })));
    };

    const handleToggleOne = (permissionId) => {
        setPermissions((prev) =>
            prev.map((p) => (p.id === permissionId ? { ...p, granted: !p.granted } : p))
        );
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const selectedIds = permissions.filter((p) => p.granted).map((p) => p.id);
            await syncUserPermissionsService(user.id, selectedIds);
            showToast('Permisos actualizados con éxito', 'success');
            onSaved();
        } catch (err) {
            const msg = err?.response?.data?.message || 'Error al guardar los permisos';
            showToast(msg, 'error');
        } finally {
            setSaving(false);
        }
    };

    if (!user) return null;

    return (
        <div
            className="usr-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
                if (e.target === e.currentTarget && !saving) onClose();
            }}
        >
            <div className="usr-modal-dialog">
                <div className="usr-modal-header">
                    <h5 className="usr-modal-title">
                        <i className="bi bi-shield-lock text-primary"></i>
                        <span>
                            Permisos de: <span className="text-primary">{user.name}</span>
                        </span>
                    </h5>
                    <button
                        type="button"
                        className="usr-modal-close"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Cerrar"
                    >
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <div className="usr-modal-body">
                    {loading ? (
                        <div className="text-center py-4 text-muted">
                            <span className="spinner-border spinner-border-sm me-2"></span>
                            Cargando permisos…
                        </div>
                    ) : error ? (
                        <div className="alert alert-danger mb-0">{error}</div>
                    ) : (
                        <>
                            <div className="usr-perm-toolbar">
                                <div style={{ flex: 1, minWidth: 220, maxWidth: 320 }}>
                                    <div className="slm-search-pill-container">
                                        <span className="slm-search-pill-icon">
                                            <i className="bi bi-search"></i>
                                        </span>
                                        <input
                                            type="text"
                                            className="slm-search-pill-input"
                                            placeholder="Buscar permiso…"
                                            value={filterText}
                                            onChange={(e) => setFilterText(e.target.value)}
                                        />
                                        {filterText && (
                                            <button
                                                type="button"
                                                className="slm-search-pill-clear-btn"
                                                onClick={() => setFilterText('')}
                                                aria-label="Limpiar"
                                            >
                                                <i className="bi bi-x-circle-fill"></i>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="d-flex align-items-center gap-3">
                                    <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
                                        {grantedCount} / {permissions.length} activos
                                    </span>

                                    <div className="form-check form-switch m-0 d-flex align-items-center gap-2">
                                        <input
                                            id="usr-perm-select-all"
                                            type="checkbox"
                                            className="form-check-input"
                                            style={{ width: '2.4em', height: '1.2em', cursor: 'pointer' }}
                                            checked={allSelected}
                                            onChange={(e) => handleToggleAll(e.target.checked)}
                                        />
                                        <label
                                            htmlFor="usr-perm-select-all"
                                            className="form-check-label small fw-semibold"
                                            style={{ cursor: 'pointer' }}
                                        >
                                            Seleccionar todo
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <div className="usr-perm-table-wrap">
                                <table className="table table-hover align-middle mb-0 table-custom">
                                    <thead>
                                        <tr>
                                            <th>Permiso</th>
                                            <th className="text-center" style={{ width: 110 }}>
                                                Acceso
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredPermissions.length === 0 ? (
                                            <tr>
                                                <td colSpan={2} className="text-center py-4 text-muted">
                                                    No se encontraron permisos con ese criterio.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredPermissions.map((perm) => (
                                                <tr
                                                    key={perm.id}
                                                    className="usr-perm-row"
                                                    onClick={() => handleToggleOne(perm.id)}
                                                >
                                                    <td className="fw-medium">{perm.name}</td>
                                                    <td
                                                        className="text-center"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            className="form-check-input"
                                                            style={{ cursor: 'pointer' }}
                                                            checked={Boolean(perm.granted)}
                                                            onChange={() => handleToggleOne(perm.id)}
                                                            aria-label={perm.name}
                                                        />
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>

                <div className="usr-modal-footer">
                    <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm rounded-pill px-4"
                        onClick={onClose}
                        disabled={saving}
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        className="btn btn-primary btn-sm rounded-pill px-4"
                        onClick={handleSave}
                        disabled={loading || saving || Boolean(error)}
                    >
                        {saving ? (
                            <>
                                <span className="spinner-border spinner-border-sm me-2"></span>
                                Guardando…
                            </>
                        ) : (
                            'Guardar Cambios'
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
