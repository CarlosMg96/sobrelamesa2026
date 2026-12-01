import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import {
    createPolicyService,
    deletePolicyService,
    getPoliciesService,
    POLICY_TYPE_OPTIONS,
    reorderPoliciesService,
    togglePolicyStatusService,
    updatePolicyService,
} from '../services/settings.service';

const INITIAL_POLICY_FORM = {
    type_politicas: 'Descripcion',
    politicas: '',
    row_order: '',
};

const stripHtmlPreview = (html, maxLen = 180) => {
    const text = String(html || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (text.length <= maxLen) return text || '(Sin contenido)';
    return `${text.slice(0, maxLen)}…`;
};

export default function PoliciesManager({ onDataChanged }) {
    const [policies, setPolicies] = useState([]);
    const [includeInactive, setIncludeInactive] = useState(false);
    const [loading, setLoading] = useState(false);
    const [reordering, setReordering] = useState(false);
    const [viewMode, setViewMode] = useState('split'); // 'split' | 'list' | 'preview'

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [editingPolicy, setEditingPolicy] = useState(null);
    const [form, setForm] = useState(INITIAL_POLICY_FORM);
    const [saving, setSaving] = useState(false);
    const [editorTab, setEditorTab] = useState('edit'); // 'edit' | 'preview'
    const textareaRef = useRef(null);

    const loadPolicies = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getPoliciesService(includeInactive);
            setPolicies(res?.data?.policies || []);
        } catch (err) {
            console.error('Error cargando políticas:', err);
            showToast(err?.response?.data?.message || 'Error al cargar políticas', 'error');
        } finally {
            setLoading(false);
        }
    }, [includeInactive]);

    useEffect(() => {
        loadPolicies();
    }, [loadPolicies]);

    const activePoliciesHtml = useMemo(() => {
        const active = policies
            .filter((p) => Number(p.status) === 1)
            .sort((a, b) => a.row_order - b.row_order || a.id - b.id);

        if (active.length === 0) {
            return '<p class="text-muted">No hay políticas activas configuradas.</p>';
        }

        return active
            .map((p) => {
                const content = String(p.politicas || '').trim();
                if (!content) return '';
                const hasHtmlTag = /<[a-z][\s\S]*>/i.test(content);
                if (hasHtmlTag) return content;
                if (p.type_politicas === 'Titulo') return `<h2>${content}</h2>`;
                if (p.type_politicas === 'Subtitulo') return `<h4>${content}</h4>`;
                return `<p>${content}</p>`;
            })
            .join('\n');
    }, [policies]);

    const openCreateModal = () => {
        setEditingPolicy(null);
        const nextOrder =
            policies.reduce((max, item) => Math.max(max, Number(item.row_order) || 0), 0) + 1;
        setForm({
            type_politicas: 'Descripcion',
            politicas: '',
            row_order: String(nextOrder),
        });
        setEditorTab('edit');
        setModalOpen(true);
    };

    const openEditModal = (policy) => {
        setEditingPolicy(policy);
        setForm({
            type_politicas: policy.type_politicas || 'Descripcion',
            politicas: policy.politicas || '',
            row_order: String(policy.row_order ?? 1),
        });
        setEditorTab('edit');
        setModalOpen(true);
    };

    const closeModal = () => {
        if (saving) return;
        setModalOpen(false);
        setEditingPolicy(null);
    };

    const wrapSelection = (before, after = '') => {
        const el = textareaRef.current;
        if (!el) return;
        const start = el.selectionStart ?? 0;
        const end = el.selectionEnd ?? 0;
        const current = form.politicas || '';
        const selected = current.slice(start, end) || 'Texto';
        const next = `${current.slice(0, start)}${before}${selected}${after}${current.slice(end)}`;
        setForm((prev) => ({ ...prev, politicas: next }));
        setTimeout(() => {
            el.focus();
            const cursor = start + before.length + selected.length + after.length;
            el.setSelectionRange(cursor, cursor);
        }, 0);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.politicas.trim()) {
            showToast('El contenido de la política es obligatorio', 'warning');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                type_politicas: form.type_politicas,
                politicas: form.politicas.trim(),
                row_order: form.row_order !== '' ? Number(form.row_order) : undefined,
            };

            if (editingPolicy) {
                const res = await updatePolicyService(editingPolicy.id, payload);
                showToast(res?.message || 'Política actualizada correctamente', 'success');
            } else {
                const res = await createPolicyService(payload);
                showToast(res?.message || 'Política creada correctamente', 'success');
            }

            setModalOpen(false);
            setEditingPolicy(null);
            await loadPolicies();
            onDataChanged?.();
        } catch (err) {
            console.error('Error guardando política:', err);
            showToast(err?.response?.data?.message || 'Error al guardar la política', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleToggleStatus = async (policy) => {
        try {
            const res = await togglePolicyStatusService(policy.id);
            showToast(res?.message || 'Estatus actualizado', 'success');
            await loadPolicies();
            onDataChanged?.();
        } catch (err) {
            console.error('Error cambiando estatus de política:', err);
            showToast(err?.response?.data?.message || 'Error al cambiar estatus', 'error');
        }
    };

    const handleDelete = async (policy) => {
        const isActive = Number(policy.status) === 1;
        const result = await showConfirm({
            title: isActive ? '¿Desactivar política?' : '¿Eliminar política permanentemente?',
            text: isActive
                ? 'La política dejará de mostrarse en cotizaciones y documentos.'
                : 'Esta acción eliminará el registro definitivamente de la base de datos.',
            confirmButtonText: isActive ? 'Sí, desactivar' : 'Sí, eliminar',
            icon: 'warning',
        });
        if (!result.isConfirmed) return;

        try {
            const res = await deletePolicyService(policy.id, !isActive);
            showToast(res?.message || 'Política eliminada', 'success');
            await loadPolicies();
            onDataChanged?.();
        } catch (err) {
            console.error('Error eliminando política:', err);
            showToast(err?.response?.data?.message || 'Error al eliminar la política', 'error');
        }
    };

    const handleMove = async (index, direction) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= policies.length) return;

        const nextList = [...policies];
        const [moved] = nextList.splice(index, 1);
        nextList.splice(targetIndex, 0, moved);

        const reindexed = nextList.map((item, idx) => ({
            ...item,
            row_order: idx + 1,
        }));
        setPolicies(reindexed);

        setReordering(true);
        try {
            await reorderPoliciesService(
                reindexed.map((item) => ({ id: item.id, row_order: item.row_order }))
            );
            showToast('Orden de políticas actualizado', 'success');
        } catch (err) {
            console.error('Error reordenando políticas:', err);
            showToast(err?.response?.data?.message || 'Error al guardar el orden', 'error');
            await loadPolicies();
        } finally {
            setReordering(false);
        }
    };

    return (
        <div>
            {/* Barra superior */}
            <div className="filter-section mb-3">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div className="d-flex flex-wrap align-items-center gap-3">
                        <div className="form-check form-switch mb-0">
                            <input
                                className="form-check-input"
                                type="checkbox"
                                id="cfgShowInactivePolicies"
                                checked={includeInactive}
                                onChange={(e) => setIncludeInactive(e.target.checked)}
                            />
                            <label
                                className="form-check-label small fw-semibold"
                                htmlFor="cfgShowInactivePolicies"
                            >
                                Mostrar inactivas
                            </label>
                        </div>

                        <div className="btn-group btn-group-sm" role="group">
                            <button
                                type="button"
                                className={`btn ${
                                    viewMode === 'split' ? 'btn-primary' : 'btn-outline-secondary'
                                }`}
                                onClick={() => setViewMode('split')}
                            >
                                <i className="bi bi-layout-split me-1" />
                                Dividida
                            </button>
                            <button
                                type="button"
                                className={`btn ${
                                    viewMode === 'list' ? 'btn-primary' : 'btn-outline-secondary'
                                }`}
                                onClick={() => setViewMode('list')}
                            >
                                <i className="bi bi-list-ol me-1" />
                                Bloques
                            </button>
                            <button
                                type="button"
                                className={`btn ${
                                    viewMode === 'preview' ? 'btn-primary' : 'btn-outline-secondary'
                                }`}
                                onClick={() => setViewMode('preview')}
                            >
                                <i className="bi bi-file-earmark-text me-1" />
                                Vista Previa
                            </button>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={openCreateModal}
                    >
                        <i className="bi bi-plus-lg me-1" />
                        Nueva Política
                    </button>
                </div>
            </div>

            {/* Contenido principal */}
            <div className="row g-3">
                {viewMode !== 'preview' && (
                    <div className={viewMode === 'split' ? 'col-lg-6' : 'col-12'}>
                        <div className="slm-table-card h-100">
                            <div className="cfg-panel-header">
                                <span className="fw-bold">
                                    <i className="bi bi-file-text me-2 text-primary" />
                                    Bloques de Políticas ({policies.length})
                                </span>
                                {reordering && (
                                    <span className="small text-muted">
                                        <span className="spinner-border spinner-border-sm me-1" />
                                        Guardando orden...
                                    </span>
                                )}
                            </div>

                            {loading ? (
                                <div className="text-center py-5 text-muted">
                                    <div className="spinner-border spinner-border-sm text-primary me-2" />
                                    Cargando políticas...
                                </div>
                            ) : policies.length === 0 ? (
                                <div className="text-center py-5 text-muted px-3">
                                    <i className="bi bi-file-earmark-x fs-3 d-block mb-2 opacity-50" />
                                    No hay políticas registradas. Haz clic en{' '}
                                    <strong>Nueva Política</strong> para comenzar.
                                </div>
                            ) : (
                                <div className="cfg-policy-list">
                                    {policies.map((policy, idx) => (
                                        <div
                                            key={policy.id}
                                            className={`cfg-policy-item ${
                                                Number(policy.status) !== 1 ? 'cfg-row-muted' : ''
                                            }`}
                                        >
                                            <div className="cfg-policy-order">
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-link p-0 cfg-order-btn"
                                                    disabled={idx === 0 || reordering}
                                                    onClick={() => handleMove(idx, -1)}
                                                    title="Subir"
                                                >
                                                    <i className="bi bi-chevron-up" />
                                                </button>
                                                <span className="cfg-order-num">#{policy.row_order}</span>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-link p-0 cfg-order-btn"
                                                    disabled={idx === policies.length - 1 || reordering}
                                                    onClick={() => handleMove(idx, 1)}
                                                    title="Bajar"
                                                >
                                                    <i className="bi bi-chevron-down" />
                                                </button>
                                            </div>

                                            <div className="cfg-policy-body">
                                                <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                                                    <span className="cfg-badge cfg-badge-oficial">
                                                        {policy.type_politicas}
                                                    </span>
                                                    <span
                                                        className={`cfg-badge ${
                                                            Number(policy.status) === 1
                                                                ? 'cfg-badge-active'
                                                                : 'cfg-badge-inactive'
                                                        }`}
                                                    >
                                                        {Number(policy.status) === 1
                                                            ? 'Activa'
                                                            : 'Inactiva'}
                                                    </span>
                                                    {policy.created_by_name && (
                                                        <span className="small text-muted">
                                                            Por: {policy.created_by_name}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="small cfg-policy-snippet">
                                                    {stripHtmlPreview(policy.politicas, 200)}
                                                </div>
                                            </div>

                                            <div className="cfg-policy-actions">
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-primary"
                                                    title="Editar"
                                                    onClick={() => openEditModal(policy)}
                                                >
                                                    <i className="bi bi-pencil" />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-secondary"
                                                    title={
                                                        Number(policy.status) === 1
                                                            ? 'Desactivar'
                                                            : 'Activar'
                                                    }
                                                    onClick={() => handleToggleStatus(policy)}
                                                >
                                                    <i
                                                        className={`bi ${
                                                            Number(policy.status) === 1
                                                                ? 'bi-eye-slash'
                                                                : 'bi-eye'
                                                        }`}
                                                    />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline-danger"
                                                    title={
                                                        Number(policy.status) === 1
                                                            ? 'Desactivar'
                                                            : 'Eliminar permanentemente'
                                                    }
                                                    onClick={() => handleDelete(policy)}
                                                >
                                                    <i className="bi bi-trash" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {viewMode !== 'list' && (
                    <div className={viewMode === 'split' ? 'col-lg-6' : 'col-12'}>
                        <div className="slm-table-card h-100">
                            <div className="cfg-panel-header">
                                <span className="fw-bold">
                                    <i className="bi bi-file-earmark-check me-2 text-success" />
                                    Vista Previa del Documento
                                    <span className="cfg-live-dot" title="Vista previa en vivo" />
                                </span>
                                <span className="small text-muted">
                                    Términos y condiciones activos
                                </span>
                            </div>
                            <div className="cfg-doc-preview-wrapper">
                                <div
                                    className="cfg-doc-preview-sheet"
                                    dangerouslySetInnerHTML={{ __html: activePoliciesHtml }}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Modal Crear / Editar Política */}
            {modalOpen && (
                <div className="cfg-modal-backdrop" onClick={closeModal}>
                    <div
                        className="cfg-modal-dialog cfg-modal-lg"
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                    >
                        <div className="cfg-modal-header">
                            <h5 className="mb-0 fw-bold">
                                <i className="bi bi-file-earmark-text me-2 text-primary" />
                                {editingPolicy ? 'Editar Política' : 'Nueva Política'}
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
                                <div className="row g-3 mb-3">
                                    <div className="col-md-6">
                                        <label className="form-label small fw-semibold">
                                            Tipo de bloque
                                        </label>
                                        <select
                                            className="form-select"
                                            value={form.type_politicas}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    type_politicas: e.target.value,
                                                }))
                                            }
                                        >
                                            {POLICY_TYPE_OPTIONS.map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label small fw-semibold">
                                            Orden (posición)
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            className="form-control"
                                            value={form.row_order}
                                            onChange={(e) =>
                                                setForm((prev) => ({
                                                    ...prev,
                                                    row_order: e.target.value,
                                                }))
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                                    <div className="btn-group btn-group-sm">
                                        <button
                                            type="button"
                                            className={`btn ${
                                                editorTab === 'edit'
                                                    ? 'btn-primary'
                                                    : 'btn-outline-secondary'
                                            }`}
                                            onClick={() => setEditorTab('edit')}
                                        >
                                            Editor HTML / Texto
                                        </button>
                                        <button
                                            type="button"
                                            className={`btn ${
                                                editorTab === 'preview'
                                                    ? 'btn-primary'
                                                    : 'btn-outline-secondary'
                                            }`}
                                            onClick={() => setEditorTab('preview')}
                                        >
                                            Vista Previa
                                        </button>
                                    </div>

                                    {editorTab === 'edit' && (
                                        <div className="btn-group btn-group-sm">
                                            <button
                                                type="button"
                                                className="btn btn-outline-secondary"
                                                title="Negrita"
                                                onClick={() => wrapSelection('<strong>', '</strong>')}
                                            >
                                                <i className="bi bi-type-bold" />
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-outline-secondary"
                                                title="Cursiva"
                                                onClick={() => wrapSelection('<em>', '</em>')}
                                            >
                                                <i className="bi bi-type-italic" />
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-outline-secondary"
                                                title="Subrayado"
                                                onClick={() => wrapSelection('<u>', '</u>')}
                                            >
                                                <i className="bi bi-type-underline" />
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-outline-secondary"
                                                title="Título"
                                                onClick={() => wrapSelection('<h2>', '</h2>')}
                                            >
                                                H2
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-outline-secondary"
                                                title="Párrafo"
                                                onClick={() => wrapSelection('<p>', '</p>')}
                                            >
                                                P
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-outline-secondary"
                                                title="Lista"
                                                onClick={() =>
                                                    wrapSelection('<ul>\n  <li>', '</li>\n</ul>')
                                                }
                                            >
                                                <i className="bi bi-list-ul" />
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {editorTab === 'edit' ? (
                                    <textarea
                                        ref={textareaRef}
                                        className="form-control cfg-html-editor"
                                        rows={12}
                                        placeholder="Escribe aquí las políticas, términos y condiciones (soporta texto plano o HTML)..."
                                        value={form.politicas}
                                        onChange={(e) =>
                                            setForm((prev) => ({
                                                ...prev,
                                                politicas: e.target.value,
                                            }))
                                        }
                                        required
                                    />
                                ) : (
                                    <div className="cfg-doc-preview-wrapper" style={{ maxHeight: '360px' }}>
                                        <div
                                            className="cfg-doc-preview-sheet"
                                            dangerouslySetInnerHTML={{
                                                __html:
                                                    form.politicas ||
                                                    '<p class="text-muted">Sin contenido para previsualizar.</p>',
                                            }}
                                        />
                                    </div>
                                )}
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
                                            Guardar Política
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
