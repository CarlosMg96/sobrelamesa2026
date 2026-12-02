import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import {
    createEventTypeService,
    getEventTypesService,
    toggleEventTypeStatusService,
    updateEventTypeService,
} from '../services/settings.service';

export default function EventTypesManager({ onDataChanged }) {
    const [eventTypes, setEventTypes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [eventoName, setEventoName] = useState('');
    const [saving, setSaving] = useState(false);

    const loadEventTypes = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getEventTypesService(true);
            setEventTypes(res?.data?.eventTypes || []);
        } catch (err) {
            console.error('Error cargando tipos de evento:', err);
            showToast(err?.response?.data?.message || 'Error al cargar tipos de evento', 'error');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadEventTypes();
    }, [loadEventTypes]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return eventTypes.filter((item) => {
            if (statusFilter === '1' && Number(item.status) !== 1) return false;
            if (statusFilter === '0' && Number(item.status) !== 0) return false;
            if (!q) return true;
            return String(item.evento || '').toLowerCase().includes(q);
        });
    }, [eventTypes, search, statusFilter]);

    const openCreateModal = () => {
        setEditingItem(null);
        setEventoName('');
        setModalOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        setEventoName(item.evento || '');
        setModalOpen(true);
    };

    const closeModal = () => {
        if (saving) return;
        setModalOpen(false);
        setEditingItem(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!eventoName.trim()) {
            showToast('El nombre del tipo de evento es obligatorio', 'warning');
            return;
        }

        setSaving(true);
        try {
            if (editingItem) {
                const res = await updateEventTypeService(editingItem.id, {
                    evento: eventoName.trim(),
                });
                showToast(res?.message || 'Tipo de evento actualizado', 'success');
            } else {
                const res = await createEventTypeService({ evento: eventoName.trim() });
                showToast(res?.message || 'Tipo de evento creado', 'success');
            }
            setModalOpen(false);
            setEditingItem(null);
            await loadEventTypes();
            onDataChanged?.();
        } catch (err) {
            console.error('Error guardando tipo de evento:', err);
            showToast(err?.response?.data?.message || 'Error al guardar tipo de evento', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleToggleStatus = async (item) => {
        const isActive = Number(item.status) === 1;
        const result = await showConfirm({
            title: isActive ? '¿Desactivar tipo de evento?' : '¿Reactivar tipo de evento?',
            text: isActive
                ? `"${item.evento}" dejará de aparecer como opción en nuevas cotizaciones.`
                : `"${item.evento}" volverá a estar disponible.`,
            confirmButtonText: isActive ? 'Sí, desactivar' : 'Sí, activar',
            icon: 'question',
        });
        if (!result.isConfirmed) return;

        try {
            const res = await toggleEventTypeStatusService(item.id);
            showToast(res?.message || 'Estatus actualizado', 'success');
            await loadEventTypes();
            onDataChanged?.();
        } catch (err) {
            console.error('Error cambiando estatus:', err);
            showToast(err?.response?.data?.message || 'Error al cambiar estatus', 'error');
        }
    };

    return (
        <div>
            <div className="filter-section mb-3">
                <div className="d-flex flex-wrap justify-content-between align-items-end gap-3">
                    <div className="d-flex flex-wrap align-items-end gap-2 flex-grow-1">
                        <div className="flex-grow-1" style={{ maxWidth: '340px' }}>
                            <label className="form-label small fw-semibold mb-1">Buscar</label>
                            <div className="input-group input-group-sm">
                                <span className="input-group-text">
                                    <i className="bi bi-search" />
                                </span>
                                <input
                                    type="text"
                                    className="form-control"
                                    placeholder="Nombre del tipo de evento..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="form-label small fw-semibold mb-1">Estatus</label>
                            <select
                                className="form-select form-select-sm"
                                style={{ minWidth: '140px' }}
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                            >
                                <option value="ALL">Todos</option>
                                <option value="1">Activos</option>
                                <option value="0">Inactivos</option>
                            </select>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={openCreateModal}
                    >
                        <i className="bi bi-plus-lg me-1" />
                        Nuevo Tipo de Evento
                    </button>
                </div>
            </div>

            <div className="slm-table-card">
                <div className="table-responsive">
                    <table className="table table-custom align-middle mb-0">
                        <thead>
                            <tr>
                                <th style={{ width: '80px' }}>ID</th>
                                <th>Tipo de Evento</th>
                                <th className="text-center" style={{ width: '140px' }}>
                                    Estatus
                                </th>
                                <th className="text-end" style={{ width: '150px' }}>
                                    Acciones
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="4" className="text-center py-5 text-muted">
                                        <div className="spinner-border spinner-border-sm text-primary me-2" />
                                        Cargando tipos de evento...
                                    </td>
                                </tr>
                            ) : filtered.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="text-center py-5 text-muted">
                                        No se encontraron tipos de evento.
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((item) => (
                                    <tr
                                        key={item.id}
                                        className={Number(item.status) !== 1 ? 'cfg-row-muted' : ''}
                                    >
                                        <td className="text-muted">#{item.id}</td>
                                        <td className="fw-semibold">{item.evento}</td>
                                        <td className="text-center">
                                            <span
                                                className={`cfg-badge ${
                                                    Number(item.status) === 1
                                                        ? 'cfg-badge-active'
                                                        : 'cfg-badge-inactive'
                                                }`}
                                            >
                                                {Number(item.status) === 1 ? 'Activo' : 'Inactivo'}
                                            </span>
                                        </td>
                                        <td className="text-end text-nowrap">
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-outline-primary me-1"
                                                title="Editar"
                                                onClick={() => openEditModal(item)}
                                            >
                                                <i className="bi bi-pencil" />
                                            </button>
                                            <button
                                                type="button"
                                                className={`btn btn-sm ${
                                                    Number(item.status) === 1
                                                        ? 'btn-outline-danger'
                                                        : 'btn-outline-success'
                                                }`}
                                                title={
                                                    Number(item.status) === 1
                                                        ? 'Desactivar'
                                                        : 'Activar'
                                                }
                                                onClick={() => handleToggleStatus(item)}
                                            >
                                                <i
                                                    className={`bi ${
                                                        Number(item.status) === 1
                                                            ? 'bi-toggle-off'
                                                            : 'bi-toggle-on'
                                                    }`}
                                                />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {modalOpen && (
                <div className="cfg-modal-backdrop" onClick={closeModal}>
                    <div
                        className="cfg-modal-dialog"
                        style={{ maxWidth: '480px' }}
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                    >
                        <div className="cfg-modal-header">
                            <h5 className="mb-0 fw-bold">
                                <i className="bi bi-tag me-2 text-primary" />
                                {editingItem ? 'Editar Tipo de Evento' : 'Nuevo Tipo de Evento'}
                            </h5>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Cerrar"
                                onClick={closeModal}
                            />
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="cfg-modal-body">
                                <label className="form-label small fw-semibold">
                                    Nombre <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="text"
                                    className="form-control"
                                    placeholder="Ej. Boda, Graduación, Corporativo..."
                                    value={eventoName}
                                    onChange={(e) => setEventoName(e.target.value)}
                                    maxLength={255}
                                    autoFocus
                                    required
                                />
                            </div>
                            <div className="cfg-modal-footer">
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary btn-sm"
                                    onClick={closeModal}
                                    disabled={saving}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary btn-sm"
                                    disabled={saving}
                                >
                                    {saving ? 'Guardando...' : 'Guardar'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
