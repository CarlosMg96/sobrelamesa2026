import React, { useMemo, useState } from 'react';
import {
    createCategoryService,
    createSubcategoryService,
    deleteCategoryService,
    deleteSubcategoryService,
    updateCategoryService,
    updateSubcategoryService,
} from '../services/products.service';
import { showConfirm, showToast } from '../../../shared/utils/alerts';

export default function CategoriesManager({
    categories = [],
    subcategories = [],
    onRefresh,
}) {
    const [mode, setMode] = useState('categories'); // 'categories' | 'subcategories'
    const [search, setSearch] = useState('');

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [nameValue, setNameValue] = useState('');
    const [diasMant, setDiasMant] = useState('0');
    const [saving, setSaving] = useState(false);

    const filteredCategories = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return categories;
        return categories.filter((c) => String(c.categoria || '').toLowerCase().includes(q));
    }, [categories, search]);

    const filteredSubcategories = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return subcategories;
        return subcategories.filter((s) => String(s.sub_categoria || '').toLowerCase().includes(q));
    }, [subcategories, search]);

    const openCreateModal = () => {
        setEditingItem(null);
        setNameValue('');
        setDiasMant('0');
        setModalOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        if (mode === 'categories') {
            setNameValue(item.categoria || '');
            setDiasMant(String(item.dias_mantenimiento ?? 0));
        } else {
            setNameValue(item.sub_categoria || '');
        }
        setModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!nameValue.trim()) {
            showToast('El nombre es obligatorio', 'warning');
            return;
        }
        setSaving(true);
        try {
            if (mode === 'categories') {
                const payload = {
                    categoria: nameValue.trim(),
                    dias_mantenimiento: Number(diasMant) || 0,
                };
                if (editingItem) {
                    await updateCategoryService(editingItem.id, payload);
                    showToast('Categoría actualizada', 'success');
                } else {
                    await createCategoryService(payload);
                    showToast('Categoría creada', 'success');
                }
            } else {
                const payload = { sub_categoria: nameValue.trim() };
                if (editingItem) {
                    await updateSubcategoryService(editingItem.id, payload);
                    showToast('Subcategoría actualizada', 'success');
                } else {
                    await createSubcategoryService(payload);
                    showToast('Subcategoría creada', 'success');
                }
            }
            setModalOpen(false);
            if (onRefresh) onRefresh();
        } catch (err) {
            console.error('Error guardando categoría/subcategoría:', err);
            showToast(err?.response?.data?.message || 'Error al guardar', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (item) => {
        const label = mode === 'categories' ? item.categoria : item.sub_categoria;
        const typeLabel = mode === 'categories' ? 'categoría' : 'subcategoría';
        const res = await showConfirm({
            title: `¿Eliminar ${typeLabel}?`,
            text: `Se archivará "${label}" y dejará de mostrarse en los catálogos activos.`,
            confirmButtonText: 'Sí, eliminar',
            icon: 'warning',
        });
        if (!res.isConfirmed) return;

        try {
            if (mode === 'categories') {
                await deleteCategoryService(item.id);
                showToast('Categoría eliminada', 'success');
            } else {
                await deleteSubcategoryService(item.id);
                showToast('Subcategoría eliminada', 'success');
            }
            if (onRefresh) onRefresh();
        } catch (err) {
            console.error('Error eliminando:', err);
            showToast(err?.response?.data?.message || 'No se pudo eliminar', 'error');
        }
    };

    const items = mode === 'categories' ? filteredCategories : filteredSubcategories;

    return (
        <div>
            <div className="filter-section mb-3">
                <div className="slm-filter-top-row">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                        <div className="btn-group">
                            <button
                                type="button"
                                className={`btn rounded-start-pill px-3 ${
                                    mode === 'categories' ? 'btn-primary' : 'btn-outline-secondary'
                                }`}
                                onClick={() => {
                                    setMode('categories');
                                    setSearch('');
                                }}
                            >
                                <i className="bi bi-tags me-1"></i>
                                Categorías ({categories.length})
                            </button>
                            <button
                                type="button"
                                className={`btn rounded-end-pill px-3 ${
                                    mode === 'subcategories' ? 'btn-primary' : 'btn-outline-secondary'
                                }`}
                                onClick={() => {
                                    setMode('subcategories');
                                    setSearch('');
                                }}
                            >
                                <i className="bi bi-diagram-2 me-1"></i>
                                Subcategorías ({subcategories.length})
                            </button>
                        </div>

                        <div className="slm-search-pill-container" style={{ minWidth: 260 }}>
                            <span className="slm-search-pill-icon">
                                <i className="bi bi-search"></i>
                            </span>
                            <input
                                type="text"
                                className="slm-search-pill-input"
                                placeholder={
                                    mode === 'categories'
                                        ? 'Filtrar categorías...'
                                        : 'Filtrar subcategorías...'
                                }
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            {search && (
                                <button
                                    type="button"
                                    className="slm-search-pill-clear-btn"
                                    onClick={() => setSearch('')}
                                >
                                    <i className="bi bi-x-circle-fill"></i>
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="slm-filter-top-actions">
                        <button
                            type="button"
                            className="btn btn-primary rounded-pill px-3 shadow-sm d-flex align-items-center gap-1"
                            onClick={openCreateModal}
                        >
                            <i className="bi bi-plus-lg"></i>
                            <span>
                                {mode === 'categories' ? 'Nueva Categoría' : 'Nueva Subcategoría'}
                            </span>
                        </button>
                    </div>
                </div>
            </div>

            <div className="slm-table-card">
                <div className="table-responsive">
                    <table className="table table-custom">
                        <thead>
                            <tr>
                                <th className="text-center" style={{ width: 90 }}>ID</th>
                                <th className="text-start ps-3">
                                    {mode === 'categories' ? 'Categoría' : 'Subcategoría'}
                                </th>
                                {mode === 'categories' && (
                                    <th className="text-center" style={{ width: 180 }}>
                                        Días Mantenimiento
                                    </th>
                                )}
                                <th className="text-center" style={{ width: 140 }}>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.length === 0 ? (
                                <tr>
                                    <td colSpan={mode === 'categories' ? 4 : 3} className="text-center py-5 text-muted">
                                        No se encontraron registros.
                                    </td>
                                </tr>
                            ) : (
                                items.map((item) => (
                                    <tr key={item.id}>
                                        <td className="text-center align-middle text-muted fw-semibold">
                                            #{item.id}
                                        </td>
                                        <td className="text-start ps-3 align-middle fw-bold">
                                            {mode === 'categories' ? item.categoria : item.sub_categoria}
                                        </td>
                                        {mode === 'categories' && (
                                            <td className="text-center align-middle">
                                                <span className="badge badge-custom bg-secondary-subtle text-secondary">
                                                    {item.dias_mantenimiento ?? 0} días
                                                </span>
                                            </td>
                                        )}
                                        <td className="text-center align-middle">
                                            <div className="d-flex justify-content-center gap-1">
                                                <button
                                                    type="button"
                                                    className="action-btn"
                                                    title="Editar"
                                                    onClick={() => openEditModal(item)}
                                                >
                                                    <i className="bi bi-pencil"></i>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="action-btn text-danger"
                                                    title="Eliminar"
                                                    onClick={() => handleDelete(item)}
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
                    <div className="slm-modal-box slm-modal-sm" onClick={(e) => e.stopPropagation()}>
                        <div className="slm-modal-header">
                            <h5 className="fw-bold mb-0">
                                {editingItem ? 'Editar' : 'Nueva'}{' '}
                                {mode === 'categories' ? 'Categoría' : 'Subcategoría'}
                            </h5>
                            <button
                                type="button"
                                className="btn-close"
                                onClick={() => setModalOpen(false)}
                            ></button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="slm-modal-body">
                                <div className="mb-3">
                                    <label className="form-label fw-semibold small mb-1">
                                        Nombre <span className="text-danger">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        placeholder={
                                            mode === 'categories' ? 'Ej. CRISTALERÍA' : 'Ej. COPAS'
                                        }
                                        value={nameValue}
                                        onChange={(e) => setNameValue(e.target.value)}
                                        required
                                        autoFocus
                                    />
                                </div>

                                {mode === 'categories' && (
                                    <div className="mb-0">
                                        <label className="form-label fw-semibold small mb-1">
                                            Días de Mantenimiento
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            className="form-control"
                                            value={diasMant}
                                            onChange={(e) => setDiasMant(e.target.value)}
                                        />
                                    </div>
                                )}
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
                                    className="btn btn-primary rounded-pill px-4"
                                    disabled={saving}
                                >
                                    {saving ? 'Guardando...' : editingItem ? 'Guardar Cambios' : 'Registrar'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
