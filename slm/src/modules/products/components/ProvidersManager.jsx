import React, { useCallback, useEffect, useState } from 'react';
import {
    createProviderService,
    deleteProviderService,
    getProductSolversService,
    getProvidersService,
    updateProviderService,
} from '../services/products.service';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import {
    COMPANY_CAP_TYPES,
    COMPANY_PAYMENT_METHODS,
    COMPANY_TYPES,
} from '../utils/productHelpers';

const INITIAL_PROVIDER_FORM = {
    empresa: '',
    clave_empresa: '',
    agente_empresa_id: '',
    rfc_empresa: '',
    num_tel_empresa: '',
    descuento_empresa: '0',
    direccion_empresa: '',
    forma_pago_autorizada_empresa: '1',
    tipo_empresa: '0',
    tipo_c_a_p: '1',
    notas_empresa: '',
};

export default function ProvidersManager({ onProvidersChanged }) {
    const [providers, setProviders] = useState([]);
    const [solvers, setSolvers] = useState([]);
    const [loading, setLoading] = useState(false);

    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [filterCap, setFilterCap] = useState('');

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [editingProvider, setEditingProvider] = useState(null);
    const [form, setForm] = useState(INITIAL_PROVIDER_FORM);
    const [saving, setSaving] = useState(false);

    const fetchProviders = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getProvidersService({
                tipo_c_a_p: filterCap || undefined,
                search: search.trim() || undefined,
            });
            setProviders(res?.data || []);
        } catch (err) {
            console.error('Error cargando proveedores:', err);
            showToast('No se pudieron cargar los proveedores', 'error');
        } finally {
            setLoading(false);
        }
    }, [filterCap, search]);

    useEffect(() => {
        fetchProviders();
    }, [fetchProviders]);

    useEffect(() => {
        const loadSolvers = async () => {
            try {
                const res = await getProductSolversService();
                setSolvers(res?.data || []);
            } catch (err) {
                console.error('Error cargando solvers:', err);
            }
        };
        loadSolvers();
    }, []);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setSearch(searchInput);
    };

    const openCreateModal = () => {
        setEditingProvider(null);
        setForm({
            ...INITIAL_PROVIDER_FORM,
            agente_empresa_id: solvers[0]?.id ? String(solvers[0].id) : '4',
        });
        setModalOpen(true);
    };

    const openEditModal = (prov) => {
        setEditingProvider(prov);
        setForm({
            empresa: prov.empresa || '',
            clave_empresa: prov.clave_empresa || '',
            agente_empresa_id: prov.agente_empresa_id ? String(prov.agente_empresa_id) : '4',
            rfc_empresa: prov.rfc_empresa || '',
            num_tel_empresa: prov.num_tel_empresa || '',
            descuento_empresa: String(prov.descuento_empresa ?? 0),
            direccion_empresa: prov.direccion_empresa || '',
            forma_pago_autorizada_empresa: String(prov.forma_pago_autorizada_empresa ?? 1),
            tipo_empresa: String(prov.tipo_empresa ?? 0),
            tipo_c_a_p: String(prov.tipo_c_a_p ?? 1),
            notas_empresa: prov.notas_empresa || '',
        });
        setModalOpen(true);
    };

    const handleFieldChange = (field, value) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.empresa.trim()) {
            showToast('El nombre de la empresa / proveedor es obligatorio', 'warning');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                empresa: form.empresa.trim(),
                clave_empresa: form.clave_empresa.trim() || null,
                agente_empresa_id: Number(form.agente_empresa_id) || 4,
                rfc_empresa: form.rfc_empresa.trim() || null,
                num_tel_empresa: form.num_tel_empresa.trim() || null,
                descuento_empresa: Number(form.descuento_empresa) || 0,
                direccion_empresa: form.direccion_empresa.trim() || null,
                forma_pago_autorizada_empresa: Number(form.forma_pago_autorizada_empresa) || 1,
                tipo_empresa: Number(form.tipo_empresa) || 0,
                tipo_c_a_p: Number(form.tipo_c_a_p) || 1,
                notas_empresa: form.notas_empresa.trim() || null,
            };

            if (editingProvider) {
                await updateProviderService(editingProvider.id, payload);
                showToast('Proveedor actualizado correctamente', 'success');
            } else {
                await createProviderService(payload);
                showToast('Proveedor registrado correctamente', 'success');
            }

            setModalOpen(false);
            fetchProviders();
            if (onProvidersChanged) onProvidersChanged();
        } catch (err) {
            console.error('Error guardando proveedor:', err);
            showToast(err?.response?.data?.message || 'Error al guardar el proveedor', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (prov) => {
        const res = await showConfirm({
            title: '¿Eliminar proveedor?',
            text: `Se archivará la empresa "${prov.empresa}" y sus contactos asociados.`,
            confirmButtonText: 'Sí, eliminar',
            icon: 'warning',
        });
        if (!res.isConfirmed) return;

        try {
            await deleteProviderService(prov.id);
            showToast('Proveedor eliminado correctamente', 'success');
            fetchProviders();
            if (onProvidersChanged) onProvidersChanged();
        } catch (err) {
            console.error('Error eliminando proveedor:', err);
            showToast(err?.response?.data?.message || 'No se pudo eliminar', 'error');
        }
    };

    const getCapLabel = (val) => {
        return COMPANY_CAP_TYPES.find((c) => c.value === Number(val))?.label || 'Proveedor';
    };

    const getPaymentLabel = (val) => {
        return COMPANY_PAYMENT_METHODS.find((m) => m.value === Number(val))?.label || '-';
    };

    return (
        <div>
            <div className="filter-section mb-3">
                <div className="slm-filter-top-row">
                    <form onSubmit={handleSearchSubmit} style={{ flex: 1, maxWidth: 420, minWidth: 260 }}>
                        <div className="slm-search-pill-container">
                            <span className="slm-search-pill-icon">
                                <i className="bi bi-search"></i>
                            </span>
                            <input
                                type="text"
                                className="slm-search-pill-input"
                                placeholder="Buscar por empresa, clave, RFC o teléfono..."
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    className="slm-search-pill-clear-btn"
                                    onClick={() => {
                                        setSearchInput('');
                                        setSearch('');
                                    }}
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
                        <select
                            className="slm-pill-select"
                            value={filterCap}
                            onChange={(e) => setFilterCap(e.target.value)}
                        >
                            <option value="">Todos los Proveedores</option>
                            {COMPANY_CAP_TYPES.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>

                        <button
                            type="button"
                            className="btn btn-primary rounded-pill px-3 shadow-sm d-flex align-items-center gap-1"
                            onClick={openCreateModal}
                        >
                            <i className="bi bi-plus-lg"></i>
                            <span>Nuevo Proveedor</span>
                        </button>
                    </div>
                </div>
            </div>

            <div className="slm-table-card">
                <div className="table-responsive">
                    <table className="table table-custom">
                        <thead>
                            <tr>
                                <th className="text-start ps-3">Empresa / Clave</th>
                                <th className="text-start">RFC / Teléfono</th>
                                <th className="text-start">Table Solver</th>
                                <th className="text-center">Relación</th>
                                <th className="text-center">Forma Pago</th>
                                <th className="text-center">Descuento</th>
                                <th className="text-center" style={{ width: 120 }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={7} className="text-center py-5">
                                        <div className="spinner-border text-primary" role="status"></div>
                                        <div className="text-muted small mt-2">Cargando proveedores...</div>
                                    </td>
                                </tr>
                            ) : providers.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="text-center py-5 text-muted">
                                        No se encontraron proveedores con los filtros seleccionados.
                                    </td>
                                </tr>
                            ) : (
                                providers.map((prov) => (
                                    <tr key={prov.id}>
                                        <td className="text-start ps-3 align-middle">
                                            <div className="fw-bold">{prov.empresa}</div>
                                            {prov.clave_empresa && (
                                                <small className="text-muted font-monospace">{prov.clave_empresa}</small>
                                            )}
                                        </td>
                                        <td className="text-start align-middle small">
                                            <div>{prov.rfc_empresa || '-'}</div>
                                            <div className="text-muted">
                                                {prov.num_tel_empresa ? (
                                                    <>
                                                        <i className="bi bi-telephone-fill me-1"></i>
                                                        {prov.num_tel_empresa}
                                                    </>
                                                ) : (
                                                    '-'
                                                )}
                                            </div>
                                        </td>
                                        <td className="text-start align-middle small">
                                            {prov.agente_nombre || '-'}
                                        </td>
                                        <td className="text-center align-middle">
                                            <span className="badge badge-custom bg-primary-subtle text-primary">
                                                {getCapLabel(prov.tipo_c_a_p)}
                                            </span>
                                        </td>
                                        <td className="text-center align-middle small">
                                            {getPaymentLabel(prov.forma_pago_autorizada_empresa)}
                                        </td>
                                        <td className="text-center align-middle">
                                            <span className="badge badge-custom bg-info-subtle text-info">
                                                {prov.descuento_empresa || 0}%
                                            </span>
                                        </td>
                                        <td className="text-center align-middle">
                                            <div className="d-flex justify-content-center gap-1">
                                                <button
                                                    type="button"
                                                    className="action-btn"
                                                    title="Editar proveedor"
                                                    onClick={() => openEditModal(prov)}
                                                >
                                                    <i className="bi bi-pencil"></i>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="action-btn text-danger"
                                                    title="Eliminar proveedor"
                                                    onClick={() => handleDelete(prov)}
                                                >
                                                    <i className="bi bi-trash"></i>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {modalOpen && (
                <div className="slm-modal-backdrop" onClick={() => setModalOpen(false)}>
                    <div className="slm-modal-box slm-modal-lg" onClick={(e) => e.stopPropagation()}>
                        <div className="slm-modal-header">
                            <div className="d-flex align-items-center gap-3">
                                <div
                                    className="rounded-circle bg-primary bg-opacity-10 text-primary d-flex align-items-center justify-content-center"
                                    style={{ width: 40, height: 40 }}
                                >
                                    <i className="bi bi-building fs-5"></i>
                                </div>
                                <div>
                                    <h5 className="fw-bold mb-0">
                                        {editingProvider ? 'Editar Proveedor / Empresa' : 'Nuevo Proveedor / Empresa'}
                                    </h5>
                                    <small className="text-muted">Registro en catálogo de empresas proveedoras</small>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="btn-close"
                                onClick={() => setModalOpen(false)}
                            ></button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div className="slm-modal-body">
                                <div className="row g-3">
                                    <div className="col-md-6">
                                        <label className="form-label fw-semibold small mb-1">
                                            Nombre de la Empresa <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm"
                                            placeholder="Ej. PROVEEDORA DEL CENTRO"
                                            value={form.empresa}
                                            onChange={(e) => handleFieldChange('empresa', e.target.value)}
                                            required
                                        />
                                    </div>
                                    <div className="col-md-3">
                                        <label className="form-label fw-semibold small mb-1">Clave</label>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm"
                                            placeholder="Ej. PROV-01"
                                            value={form.clave_empresa}
                                            onChange={(e) => handleFieldChange('clave_empresa', e.target.value)}
                                        />
                                    </div>
                                    <div className="col-md-3">
                                        <label className="form-label fw-semibold small mb-1">Table Solver</label>
                                        <select
                                            className="form-select form-select-sm"
                                            value={form.agente_empresa_id}
                                            onChange={(e) => handleFieldChange('agente_empresa_id', e.target.value)}
                                        >
                                            {solvers.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="col-md-4">
                                        <label className="form-label fw-semibold small mb-1">RFC</label>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm"
                                            placeholder="RFC"
                                            value={form.rfc_empresa}
                                            onChange={(e) => handleFieldChange('rfc_empresa', e.target.value)}
                                        />
                                    </div>
                                    <div className="col-md-4">
                                        <label className="form-label fw-semibold small mb-1">Teléfono</label>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm"
                                            placeholder="Teléfono de contacto"
                                            value={form.num_tel_empresa}
                                            onChange={(e) => handleFieldChange('num_tel_empresa', e.target.value)}
                                        />
                                    </div>
                                    <div className="col-md-4">
                                        <label className="form-label fw-semibold small mb-1">Descuento (%)</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            max="100"
                                            className="form-control form-control-sm"
                                            value={form.descuento_empresa}
                                            onChange={(e) => handleFieldChange('descuento_empresa', e.target.value)}
                                        />
                                    </div>

                                    <div className="col-md-6">
                                        <label className="form-label fw-semibold small mb-1">Dirección</label>
                                        <input
                                            type="text"
                                            className="form-control form-control-sm"
                                            placeholder="Dirección"
                                            value={form.direccion_empresa}
                                            onChange={(e) => handleFieldChange('direccion_empresa', e.target.value)}
                                        />
                                    </div>
                                    <div className="col-md-3">
                                        <label className="form-label fw-semibold small mb-1">Forma de Pago</label>
                                        <select
                                            className="form-select form-select-sm"
                                            value={form.forma_pago_autorizada_empresa}
                                            onChange={(e) =>
                                                handleFieldChange('forma_pago_autorizada_empresa', e.target.value)
                                            }
                                        >
                                            {COMPANY_PAYMENT_METHODS.map((m) => (
                                                <option key={m.value} value={m.value}>
                                                    {m.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="col-md-3">
                                        <label className="form-label fw-semibold small mb-1">Tipo Empresa</label>
                                        <select
                                            className="form-select form-select-sm"
                                            value={form.tipo_empresa}
                                            onChange={(e) => handleFieldChange('tipo_empresa', e.target.value)}
                                        >
                                            {COMPANY_TYPES.map((t) => (
                                                <option key={t.value} value={t.value}>
                                                    {t.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="col-md-4">
                                        <label className="form-label fw-semibold small mb-1">Tipo de Relación</label>
                                        <select
                                            className="form-select form-select-sm"
                                            value={form.tipo_c_a_p}
                                            onChange={(e) => handleFieldChange('tipo_c_a_p', e.target.value)}
                                        >
                                            {COMPANY_CAP_TYPES.map((c) => (
                                                <option key={c.value} value={c.value}>
                                                    {c.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="col-md-8">
                                        <label className="form-label fw-semibold small mb-1">Notas</label>
                                        <textarea
                                            className="form-control form-control-sm"
                                            rows={2}
                                            placeholder="Observaciones adicionales..."
                                            value={form.notas_empresa}
                                            onChange={(e) => handleFieldChange('notas_empresa', e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="slm-modal-footer">
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary rounded-pill px-4"
                                    onClick={() => setModalOpen(false)}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary rounded-pill px-4 shadow-sm"
                                    disabled={saving}
                                >
                                    {saving
                                        ? 'Guardando...'
                                        : editingProvider
                                        ? 'Guardar Cambios'
                                        : 'Registrar Proveedor'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
