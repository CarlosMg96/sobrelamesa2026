import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import {
    createHolidayService,
    deleteHolidayService,
    getHolidaysService,
    HOLIDAY_ACTION_OPTIONS,
    HOLIDAY_ORIGIN_OPTIONS,
    seedHolidaysService,
    toggleHolidayService,
    updateHolidayService,
} from '../services/settings.service';

const INITIAL_FORM = {
    fecha: '',
    nombre: '',
    tipo: 'PERSONALIZADO',
    bloqueado: true,
    tipo_accion: 'ALERTA',
    costo_extra: 0,
    porcentaje_extra: 0,
    forzar_tipo_horario: '',
    notas: '',
};

const formatDateEs = (ymd) => {
    if (!ymd) return '-';
    const [y, m, d] = String(ymd).split('-').map(Number);
    if (!y || !m || !d) return ymd;
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('es-MX', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

const getActionLabel = (action) => {
    const found = HOLIDAY_ACTION_OPTIONS.find((opt) => opt.value === action);
    return found ? found.label : action || 'Alerta';
};

export default function HolidaysManager({ onDataChanged }) {
    const currentYear = new Date().getFullYear();
    const yearOptions = useMemo(() => {
        const list = [];
        for (let y = currentYear - 1; y <= currentYear + 3; y += 1) {
            list.push(y);
        }
        return list;
    }, [currentYear]);

    const [selectedYear, setSelectedYear] = useState(String(currentYear));
    const [search, setSearch] = useState('');
    const [originFilter, setOriginFilter] = useState('ALL');
    const [statusFilter, setStatusFilter] = useState('ALL');

    const [holidays, setHolidays] = useState([]);
    const [loading, setLoading] = useState(false);
    const [seeding, setSeeding] = useState(false);

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [editingHoliday, setEditingHoliday] = useState(null);
    const [form, setForm] = useState(INITIAL_FORM);
    const [saving, setSaving] = useState(false);

    const loadHolidays = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getHolidaysService(selectedYear);
            setHolidays(res?.data?.holidays || []);
        } catch (err) {
            console.error('Error cargando días feriados:', err);
            showToast(err?.response?.data?.message || 'Error al cargar días feriados', 'error');
        } finally {
            setLoading(false);
        }
    }, [selectedYear]);

    useEffect(() => {
        loadHolidays();
    }, [loadHolidays]);

    const filteredHolidays = useMemo(() => {
        const q = search.trim().toLowerCase();
        return holidays.filter((item) => {
            if (originFilter !== 'ALL' && item.tipo !== originFilter) return false;
            if (statusFilter === 'BLOCKED' && !item.bloqueado) return false;
            if (statusFilter === 'UNBLOCKED' && item.bloqueado) return false;
            if (!q) return true;
            return (
                String(item.nombre || '').toLowerCase().includes(q) ||
                String(item.fecha || '').toLowerCase().includes(q) ||
                String(item.notas || '').toLowerCase().includes(q)
            );
        });
    }, [holidays, originFilter, statusFilter, search]);

    const openCreateModal = () => {
        const today = new Date().toISOString().split('T')[0];
        setEditingHoliday(null);
        setForm({
            ...INITIAL_FORM,
            fecha: today,
        });
        setModalOpen(true);
    };

    const openEditModal = (item) => {
        setEditingHoliday(item);
        setForm({
            fecha: item.fecha || '',
            nombre: item.nombre || '',
            tipo: item.tipo || 'PERSONALIZADO',
            bloqueado: Boolean(item.bloqueado),
            tipo_accion: item.tipo_accion || 'ALERTA',
            costo_extra: Number(item.costo_extra) || 0,
            porcentaje_extra: Number(item.porcentaje_extra) || 0,
            forzar_tipo_horario: item.forzar_tipo_horario || '',
            notas: item.notas || '',
        });
        setModalOpen(true);
    };

    const closeModal = () => {
        if (saving) return;
        setModalOpen(false);
        setEditingHoliday(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.fecha) {
            showToast('La fecha es obligatoria', 'warning');
            return;
        }
        if (!form.nombre.trim()) {
            showToast('El nombre de la festividad o motivo es obligatorio', 'warning');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                fecha: form.fecha,
                nombre: form.nombre.trim(),
                tipo: form.tipo,
                bloqueado: Boolean(form.bloqueado),
                tipo_accion: form.tipo_accion,
                costo_extra: Number(form.costo_extra) || 0,
                porcentaje_extra: Number(form.porcentaje_extra) || 0,
                forzar_tipo_horario: form.forzar_tipo_horario.trim() || null,
                notas: form.notas.trim() || null,
            };

            if (editingHoliday) {
                const res = await updateHolidayService(editingHoliday.id, payload);
                showToast(res?.message || 'Día feriado actualizado', 'success');
            } else {
                const res = await createHolidayService(payload);
                showToast(res?.message || 'Fecha bloqueada agregada', 'success');
            }

            setModalOpen(false);
            setEditingHoliday(null);
            await loadHolidays();
            onDataChanged?.();
        } catch (err) {
            console.error('Error guardando día feriado:', err);
            showToast(err?.response?.data?.message || 'Error al guardar la fecha', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleToggleBlocked = async (item) => {
        try {
            const res = await toggleHolidayService(item.id);
            showToast(res?.message || 'Estado actualizado', 'success');
            await loadHolidays();
            onDataChanged?.();
        } catch (err) {
            console.error('Error cambiando estado del día feriado:', err);
            showToast(err?.response?.data?.message || 'No se pudo cambiar el estado', 'error');
        }
    };

    const handleDelete = async (item) => {
        const result = await showConfirm({
            title: '¿Eliminar fecha?',
            text: `Se eliminará "${item.nombre}" (${item.fecha}) del listado de días feriados.`,
            confirmButtonText: 'Sí, eliminar',
            icon: 'warning',
        });
        if (!result.isConfirmed) return;

        try {
            const res = await deleteHolidayService(item.id);
            showToast(res?.message || 'Fecha eliminada correctamente', 'success');
            await loadHolidays();
            onDataChanged?.();
        } catch (err) {
            console.error('Error eliminando día feriado:', err);
            showToast(err?.response?.data?.message || 'Error al eliminar la fecha', 'error');
        }
    };

    const handleSeedYear = async () => {
        const targetYear = selectedYear === 'ALL' ? currentYear : Number(selectedYear);
        setSeeding(true);
        try {
            const res = await seedHolidaysService(targetYear);
            showToast(res?.message || `Feriados oficiales de México cargados para ${targetYear}`, 'success');
            await loadHolidays();
            onDataChanged?.();
        } catch (err) {
            console.error('Error cargando feriados MX:', err);
            showToast(err?.response?.data?.message || 'Error al cargar feriados oficiales', 'error');
        } finally {
            setSeeding(false);
        }
    };

    return (
        <div>
            {/* Barra de filtros y acciones */}
            <div className="filter-section mb-3">
                <div className="d-flex flex-wrap justify-content-between align-items-end gap-3">
                    <div className="d-flex flex-wrap align-items-end gap-2 flex-grow-1">
                        <div>
                            <label className="form-label small fw-semibold mb-1">Año</label>
                            <select
                                className="form-select form-select-sm"
                                style={{ minWidth: '125px' }}
                                value={selectedYear}
                                onChange={(e) => setSelectedYear(e.target.value)}
                            >
                                {yearOptions.map((y) => (
                                    <option key={y} value={String(y)}>
                                        Año {y}
                                    </option>
                                ))}
                                <option value="ALL">Todos</option>
                            </select>
                        </div>

                        <div>
                            <label className="form-label small fw-semibold mb-1">Origen</label>
                            <select
                                className="form-select form-select-sm"
                                style={{ minWidth: '140px' }}
                                value={originFilter}
                                onChange={(e) => setOriginFilter(e.target.value)}
                            >
                                <option value="ALL">Todos</option>
                                {HOLIDAY_ORIGIN_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="form-label small fw-semibold mb-1">Estado</label>
                            <select
                                className="form-select form-select-sm"
                                style={{ minWidth: '145px' }}
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                            >
                                <option value="ALL">Todos</option>
                                <option value="BLOCKED">Bloqueados</option>
                                <option value="UNBLOCKED">Desbloqueados</option>
                            </select>
                        </div>

                        <div className="flex-grow-1" style={{ minWidth: '200px' }}>
                            <label className="form-label small fw-semibold mb-1">Buscar</label>
                            <div className="input-group input-group-sm">
                                <span className="input-group-text">
                                    <i className="bi bi-search" />
                                </span>
                                <input
                                    type="text"
                                    className="form-control"
                                    placeholder="Nombre, fecha o notas..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="d-flex flex-wrap gap-2">
                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={handleSeedYear}
                            disabled={seeding}
                        >
                            <i className={`bi bi-arrow-repeat me-1 ${seeding ? 'cfg-spin' : ''}`} />
                            Cargar Feriados MX ({selectedYear === 'ALL' ? currentYear : selectedYear})
                        </button>
                        <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={openCreateModal}
                        >
                            <i className="bi bi-plus-lg me-1" />
                            Bloquear Nueva Fecha
                        </button>
                    </div>
                </div>
            </div>

            {/* Nota informativa */}
            <div className="cfg-info-banner mb-3">
                <i className="bi bi-info-circle-fill" />
                <span>
                    Los días marcados como <strong>Bloqueado</strong> mostrarán una alerta o aplicarán la
                    regla configurada cuando se seleccionen en una cotización o evento.
                </span>
            </div>

            {/* Tabla */}
            <div className="slm-table-card">
                <div className="table-responsive">
                    <table className="table table-custom align-middle mb-0">
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Festividad / Motivo</th>
                                <th>Origen</th>
                                <th>Regla / Cargo</th>
                                <th className="text-center">Estado</th>
                                <th className="text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="text-center py-5 text-muted">
                                        <div className="spinner-border spinner-border-sm text-primary me-2" />
                                        Cargando días feriados...
                                    </td>
                                </tr>
                            ) : filteredHolidays.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="text-center py-5 text-muted">
                                        <i className="bi bi-calendar-x fs-3 d-block mb-2 opacity-50" />
                                        No se encontraron días feriados con los filtros seleccionados.
                                    </td>
                                </tr>
                            ) : (
                                filteredHolidays.map((item) => (
                                    <tr
                                        key={item.id}
                                        className={!item.bloqueado ? 'cfg-row-muted' : ''}
                                    >
                                        <td className="text-nowrap">
                                            <div className="fw-semibold">{formatDateEs(item.fecha)}</div>
                                            <div className="small text-muted">{item.fecha}</div>
                                        </td>
                                        <td>
                                            <div className="fw-semibold">{item.nombre}</div>
                                            {item.notas && (
                                                <div className="small text-muted text-truncate" style={{ maxWidth: '320px' }}>
                                                    {item.notas}
                                                </div>
                                            )}
                                        </td>
                                        <td>
                                            <span
                                                className={`cfg-badge ${
                                                    item.tipo === 'OFICIAL'
                                                        ? 'cfg-badge-oficial'
                                                        : 'cfg-badge-custom'
                                                }`}
                                            >
                                                {item.tipo === 'OFICIAL' ? 'Oficial MX' : 'Personalizado'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="small fw-semibold">
                                                {getActionLabel(item.tipo_accion)}
                                            </div>
                                            {(item.costo_extra > 0 || item.porcentaje_extra > 0) && (
                                                <div className="small text-muted">
                                                    {item.costo_extra > 0 && `+$${item.costo_extra.toFixed(2)} `}
                                                    {item.porcentaje_extra > 0 && `+${item.porcentaje_extra}%`}
                                                </div>
                                            )}
                                        </td>
                                        <td className="text-center">
                                            <button
                                                type="button"
                                                className={`btn btn-sm cfg-status-pill ${
                                                    item.bloqueado
                                                        ? 'cfg-status-blocked'
                                                        : 'cfg-status-unblocked'
                                                }`}
                                                onClick={() => handleToggleBlocked(item)}
                                                title="Haz clic para cambiar el estado"
                                            >
                                                <i
                                                    className={`bi ${
                                                        item.bloqueado ? 'bi-lock-fill' : 'bi-unlock-fill'
                                                    } me-1`}
                                                />
                                                {item.bloqueado ? 'Bloqueado' : 'Desbloqueado'}
                                            </button>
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
                                                className="btn btn-sm btn-outline-danger"
                                                title="Eliminar"
                                                onClick={() => handleDelete(item)}
                                            >
                                                <i className="bi bi-trash" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal Crear / Editar Día Feriado */}
            {modalOpen && (
                <div className="cfg-modal-backdrop" onClick={closeModal}>
                    <div
                        className="cfg-modal-dialog"
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                    >
                        <div className="cfg-modal-header">
                            <h5 className="mb-0 fw-bold">
                                <i className="bi bi-calendar-event me-2 text-primary" />
                                {editingHoliday ? 'Editar Día Feriado' : 'Bloquear Nueva Fecha'}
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
                                <div className="row g-3">
                                    <div className="col-md-5">
                                        <label className="form-label small fw-semibold">
                                            Fecha <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="date"
                                            className="form-control"
                                            value={form.fecha}
                                            onChange={(e) =>
                                                setForm((prev) => ({ ...prev, fecha: e.target.value }))
                                            }
                                            required
                                        />
                                    </div>
                                    <div className="col-md-7">
                                        <label className="form-label small fw-semibold">
                                            Festividad / Motivo <span className="text-danger">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            placeholder="Ej. Mantenimiento de bodega, Día inhábil..."
                                            value={form.nombre}
                                            onChange={(e) =>
                                                setForm((prev) => ({ ...prev, nombre: e.target.value }))
                                            }
                                            maxLength={191}
                                            required
                                        />
                                    </div>

                                    <div className="col-md-4">
                                        <label className="form-label small fw-semibold">Origen</label>
                                        <select
                                            className="form-select"
                                            value={form.tipo}
                                            onChange={(e) =>
                                                setForm((prev) => ({ ...prev, tipo: e.target.value }))
                                            }
                                        >
                                            {HOLIDAY_ORIGIN_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="col-md-4">
                                        <label className="form-label small fw-semibold">Tipo de acción</label>
                                        <select
                                            className="form-select"
                                            value={form.tipo_accion}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    tipo_accion: e.target.value,
                                                }))
                                            }
                                        >
                                            {HOLIDAY_ACTION_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="col-md-4">
                                        <label className="form-label small fw-semibold">Estado</label>
                                        <select
                                            className="form-select"
                                            value={form.bloqueado ? '1' : '0'}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    bloqueado: e.target.value === '1',
                                                }))
                                            }
                                        >
                                            <option value="1">Bloqueado (Activo)</option>
                                            <option value="0">Desbloqueado (Inactivo)</option>
                                        </select>
                                    </div>

                                    <div className="col-md-6">
                                        <label className="form-label small fw-semibold">
                                            Costo extra (MXN)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            className="form-control"
                                            value={form.costo_extra}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    costo_extra: e.target.value,
                                                }))
                                            }
                                        />
                                    </div>

                                    <div className="col-md-6">
                                        <label className="form-label small fw-semibold">
                                            Porcentaje extra (%)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            max="100"
                                            className="form-control"
                                            value={form.porcentaje_extra}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    porcentaje_extra: e.target.value,
                                                }))
                                            }
                                        />
                                    </div>

                                    <div className="col-12">
                                        <label className="form-label small fw-semibold">
                                            Notas adicionales
                                        </label>
                                        <textarea
                                            className="form-control"
                                            rows={3}
                                            placeholder="Instrucciones internas o condiciones especiales para esta fecha..."
                                            value={form.notas}
                                            onChange={(e) =>
                                                setForm((prev) => ({ ...prev, notas: e.target.value }))
                                            }
                                        />
                                    </div>
                                </div>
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
                                    {saving ? (
                                        <>
                                            <span className="spinner-border spinner-border-sm me-1" />
                                            Guardando...
                                        </>
                                    ) : (
                                        <>
                                            <i className="bi bi-check-lg me-1" />
                                            Guardar Fecha
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
