import React, { useEffect, useState } from 'react';
import { changeProductStockService } from '../services/products.service';
import { showToast } from '../../../shared/utils/alerts';
import { STOCK_MOVEMENT_OPTIONS } from '../utils/productHelpers';

export default function StockAdjustModal({ isOpen, onClose, product, onSaved }) {
    const [newStock, setNewStock] = useState('');
    const [tipoNota, setTipoNota] = useState('1');
    const [comentario, setComentario] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (isOpen && product) {
            setNewStock(String(product.stock ?? 0));
            setTipoNota('1');
            setComentario('');
        }
    }, [isOpen, product]);

    if (!isOpen || !product) return null;

    const currentStock = Number(product.stock) || 0;
    const parsedNewStock = Number(newStock);
    const diff = Number.isNaN(parsedNewStock) ? 0 : parsedNewStock - currentStock;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (newStock === '' || Number.isNaN(parsedNewStock) || parsedNewStock < 0) {
            showToast('Ingresa un stock válido (0 o mayor)', 'warning');
            return;
        }
        if (parsedNewStock === currentStock) {
            showToast('El nuevo stock coincide con el stock actual', 'warning');
            return;
        }

        setSaving(true);
        try {
            const res = await changeProductStockService(product.id, {
                cantidad_productos: parsedNewStock,
                tipo_nota: Number(tipoNota),
                comentario_historial: comentario.trim() || null,
            });
            showToast(res?.message || 'Stock actualizado correctamente', 'success');
            if (onSaved) onSaved();
            onClose();
        } catch (err) {
            console.error('Error cambiando stock:', err);
            const msg = err?.response?.data?.message || 'No se pudo actualizar el stock';
            showToast(msg, 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="slm-modal-backdrop" onClick={onClose}>
            <div className="slm-modal-box slm-modal-sm" onClick={(e) => e.stopPropagation()}>
                <div className="slm-modal-header">
                    <div className="d-flex align-items-center gap-3">
                        <div
                            className="rounded-circle bg-success bg-opacity-10 text-success d-flex align-items-center justify-content-center"
                            style={{ width: 40, height: 40 }}
                        >
                            <i className="bi bi-box-seam fs-5"></i>
                        </div>
                        <div>
                            <h5 className="fw-bold mb-0">Ajustar Stock</h5>
                            <small className="text-muted text-truncate d-block" style={{ maxWidth: 320 }}>
                                {product.clave ? `[${product.clave}] ` : ''}
                                {product.producto}
                            </small>
                        </div>
                    </div>
                    <button type="button" className="btn-close" aria-label="Cerrar" onClick={onClose}></button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="slm-modal-body">
                        <div className="d-flex justify-content-between align-items-center p-3 rounded-3 mb-3 border">
                            <div>
                                <div className="small text-muted">Stock Actual</div>
                                <div className="fs-4 fw-bold">{currentStock}</div>
                            </div>
                            <i className="bi bi-arrow-right fs-4 text-muted"></i>
                            <div className="text-end">
                                <div className="small text-muted">Diferencia</div>
                                <div
                                    className={`fs-5 fw-bold ${
                                        diff > 0 ? 'text-success' : diff < 0 ? 'text-danger' : 'text-muted'
                                    }`}
                                >
                                    {diff > 0 ? `+${diff}` : diff}
                                </div>
                            </div>
                        </div>

                        <div className="mb-3">
                            <label className="form-label fw-semibold small mb-1">
                                Nuevo Stock Total <span className="text-danger">*</span>
                            </label>
                            <div className="input-group">
                                <span className="input-group-text">
                                    <i className="bi bi-hash"></i>
                                </span>
                                <input
                                    type="number"
                                    min="0"
                                    className="form-control fw-bold"
                                    value={newStock}
                                    onChange={(e) => setNewStock(e.target.value)}
                                    required
                                />
                                <span className="input-group-text small">unidades</span>
                            </div>
                        </div>

                        <div className="mb-3">
                            <label className="form-label fw-semibold small mb-1">
                                Tipo de Movimiento <span className="text-danger">*</span>
                            </label>
                            <select
                                className="form-select"
                                value={tipoNota}
                                onChange={(e) => setTipoNota(e.target.value)}
                                required
                            >
                                {STOCK_MOVEMENT_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="mb-0">
                            <label className="form-label fw-semibold small mb-1">Comentario / Justificación</label>
                            <textarea
                                className="form-control"
                                rows={3}
                                maxLength={200}
                                placeholder="Motivo del ajuste de inventario..."
                                value={comentario}
                                onChange={(e) => setComentario(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="slm-modal-footer">
                        <button type="button" className="btn btn-outline-secondary rounded-pill px-4" onClick={onClose}>
                            Cancelar
                        </button>
                        <button type="submit" className="btn btn-primary rounded-pill px-4 shadow-sm" disabled={saving}>
                            {saving ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2"></span>
                                    Guardando...
                                </>
                            ) : (
                                'Guardar Stock'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
