import React, { useCallback, useEffect, useState } from 'react';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import {
    createInternalCommentService,
    deleteInternalCommentService,
    getInternalCommentsService,
    updateInternalCommentService,
} from '../services/warehouse.service';

export default function InternalCommentsModal({ event, onClose, onChanged }) {
    const [loading, setLoading] = useState(true);
    const [comments, setComments] = useState([]);
    const [currentUserId, setCurrentUserId] = useState(null);
    const [newComment, setNewComment] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const [editingId, setEditingId] = useState(null);
    const [editingText, setEditingText] = useState('');

    const loadComments = useCallback(async () => {
        if (!event?.id) return;
        setLoading(true);
        try {
            const res = await getInternalCommentsService(event.id);
            setComments(res?.data?.comments || []);
            setCurrentUserId(res?.data?.currentUserId ?? null);
        } catch (err) {
            console.error('Error cargando comentarios:', err);
            showToast('Error al cargar comentarios internos', 'error');
        } finally {
            setLoading(false);
        }
    }, [event?.id]);

    useEffect(() => {
        loadComments();
    }, [loadComments]);

    const handleCreate = async (e) => {
        e.preventDefault();
        const trimmed = newComment.trim();
        if (!trimmed) {
            showToast('Escribe un comentario', 'warning');
            return;
        }
        setSubmitting(true);
        try {
            await createInternalCommentService(event.id, trimmed);
            setNewComment('');
            showToast('Comentario guardado', 'success');
            await loadComments();
            if (onChanged) onChanged();
        } catch (err) {
            console.error('Error guardando comentario:', err);
            showToast('Error al guardar el comentario', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleSaveEdit = async (commentId) => {
        const trimmed = editingText.trim();
        if (!trimmed) {
            showToast('El comentario no puede estar vacío', 'warning');
            return;
        }
        try {
            await updateInternalCommentService(commentId, trimmed);
            setEditingId(null);
            setEditingText('');
            showToast('Comentario actualizado', 'success');
            await loadComments();
            if (onChanged) onChanged();
        } catch (err) {
            console.error('Error actualizando comentario:', err);
            showToast('No se pudo actualizar el comentario', 'error');
        }
    };

    const handleDelete = async (commentId) => {
        const confirmRes = await showConfirm({
            title: 'Eliminar comentario',
            text: '¿Deseas eliminar este comentario interno?',
            confirmButtonText: 'Eliminar',
        });
        if (!confirmRes.isConfirmed) return;

        try {
            await deleteInternalCommentService(commentId);
            showToast('Comentario eliminado', 'success');
            await loadComments();
            if (onChanged) onChanged();
        } catch (err) {
            console.error('Error eliminando comentario:', err);
            showToast('No se pudo eliminar el comentario', 'error');
        }
    };

    if (!event) return null;

    return (
        <div className="wh-modal-backdrop" onClick={onClose}>
            <div className="wh-modal sm" onClick={(e) => e.stopPropagation()}>
                <div className="wh-modal-header">
                    <h4 className="wh-modal-title">
                        <i className="bi bi-chat-left-text text-warning" />
                        Comentarios Internos · Evento #{event.folio || event.id}
                    </h4>
                    <button type="button" className="wh-modal-close" onClick={onClose} aria-label="Cerrar">
                        <i className="bi bi-x-lg" />
                    </button>
                </div>

                <div className="wh-modal-body">
                    <form onSubmit={handleCreate} style={{ marginBottom: '1rem' }}>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <input
                                type="text"
                                maxLength={255}
                                className="wh-input"
                                style={{ flex: 1 }}
                                placeholder="Agregar nota interna de almacén (máx. 255 caracteres)..."
                                value={newComment}
                                onChange={(e) => setNewComment(e.target.value)}
                            />
                            <button
                                type="submit"
                                className="wh-btn wh-btn-primary"
                                disabled={submitting || !newComment.trim()}
                            >
                                <i className="bi bi-send" /> Guardar
                            </button>
                        </div>
                    </form>

                    {loading ? (
                        <div className="wh-loading">Cargando comentarios...</div>
                    ) : comments.length === 0 ? (
                        <div className="wh-loading">No hay comentarios registrados para este evento.</div>
                    ) : (
                        comments.map((c) => {
                            const isOwner = currentUserId && Number(c.userId) === Number(currentUserId);
                            const isEditing = editingId === c.id;
                            return (
                                <div key={c.id} className="wh-comment-item">
                                    <div className="wh-comment-meta">
                                        <span>
                                            <strong>{c.userName}</strong> · {c.createdAt}
                                        </span>
                                        {isOwner && !isEditing && (
                                            <div style={{ display: 'flex', gap: '0.25rem' }}>
                                                <button
                                                    type="button"
                                                    className="wh-icon-btn"
                                                    title="Editar"
                                                    onClick={() => {
                                                        setEditingId(c.id);
                                                        setEditingText(c.comentario);
                                                    }}
                                                >
                                                    <i className="bi bi-pencil" />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="wh-icon-btn"
                                                    title="Eliminar"
                                                    onClick={() => handleDelete(c.id)}
                                                >
                                                    <i className="bi bi-trash" />
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {isEditing ? (
                                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                                            <input
                                                type="text"
                                                maxLength={255}
                                                className="wh-input"
                                                style={{ flex: 1 }}
                                                value={editingText}
                                                onChange={(e) => setEditingText(e.target.value)}
                                            />
                                            <button
                                                type="button"
                                                className="wh-btn wh-btn-primary"
                                                onClick={() => handleSaveEdit(c.id)}
                                            >
                                                Guardar
                                            </button>
                                            <button
                                                type="button"
                                                className="wh-btn"
                                                onClick={() => {
                                                    setEditingId(null);
                                                    setEditingText('');
                                                }}
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="wh-comment-text">{c.comentario}</div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="wh-modal-footer">
                    <span style={{ fontSize: '0.78rem', color: 'var(--slm-text-subtitle)' }}>
                        Total: {comments.length} comentario(s)
                    </span>
                    <button type="button" className="wh-btn" onClick={onClose}>
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}
