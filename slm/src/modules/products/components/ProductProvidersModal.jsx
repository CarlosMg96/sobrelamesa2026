import React, { useEffect, useState, useCallback } from 'react';
import {
    deleteProductProviderService,
    getProductProvidersService,
    upsertProductProviderService,
} from '../services/products.service';
import { showConfirm, showToast } from '../../../shared/utils/alerts';
import { formatCurrency } from '../utils/productHelpers';

export default function ProductProvidersModal({ isOpen, onClose, product, providers = [] }) {
    const [loading, setLoading] = useState(false);
    const [links, setLinks] = useState([]);
    const [selectedProviderId, setSelectedProviderId] = useState('');
    const [precioCompra, setPrecioCompra] = useState('');
    const [saving, setSaving] = useState(false);

    const fetchLinks = useCallback(async () => {
        if (!product?.id) return;
        setLoading(true);
        try {
            const res = await getProductProvidersService(product.id);
            setLinks(res?.data || []);
        } catch (err) {
            console.error('Error cargando proveedores del producto:', err);
            showToast('Error al cargar proveedores del producto', 'error');
        } finally {
            setLoading(false);
        }
    }, [product]);

    useEffect(() => {
        if (isOpen && product?.id) {
            setSelectedProviderId('');
            setPrecioCompra('');
            fetchLinks();
        }
    }, [isOpen, product, fetchLinks]);

    if (!isOpen || !product) return null;

    const handleAddLink = async (e) => {
        e.preventDefault();
        if (!selectedProviderId) {
            showToast('Selecciona un proveedor', 'warning');
            return;
        }
        setSaving(true);
        try {
            await upsertProductProviderService(product.id, {
                proveedor_id: Number(selectedProviderId),
                precio_compra: Number(precioCompra) || 0,
            });
            showToast('Proveedor asociado correctamente', 'success');
            setSelectedProviderId('');
            setPrecioCompra('');
            fetchLinks();
        } catch (err) {
            console.error('Error asociando proveedor:', err);
            showToast('No se pudo asociar el proveedor', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteLink = async (link) => {
        const result = await showConfirm({
            title: '¿Eliminar relación?',
            text: `Se desvinculará "${link.empresa}" de este producto.`,
            confirmButtonText: 'Sí, desvincular',
            icon: 'warning',
        });
        if (!result.isConfirmed) return;

        try {
            await deleteProductProviderService(link.prov_pro_id);
            showToast('Proveedor desvinculado', 'success');
            fetchLinks();
        } catch (err) {
            console.error('Error eliminando relación proveedor-producto:', err);
            showToast('No se pudo desvincular el proveedor', 'error');
        }
    };

    return (
        <div className="slm-modal-backdrop" onClick={onClose}>
            <div className="slm-modal-box slm-modal-lg" onClick={(e) => e.stopPropagation()}>
                <div className="slm-modal-header">
                    <div className="d-flex align-items-center gap-3">
                        <div
                            className="rounded-circle bg-info bg-opacity-10 text-info d-flex align-items-center justify-content-center"
                            style={{ width: 40, height: 40 }}
                        >
                            <i className="bi bi-truck fs-5"></i>
                        </div>
                        <div>
                            <h5 className="fw-bold mb-0">Proveedores del Producto</h5>
                            <small className="text-muted">
                                {product.clave ? `[${product.clave}] ` : ''}
                                {product.producto}
                            </small>
                        </div>
                    </div>
                    <button type="button" className="btn-close" aria-label="Cerrar" onClick={onClose}></button>
                </div>

                <div className="slm-modal-body">
                    {/* Formulario rápido para vincular o actualizar precio */}
                    <form onSubmit={handleAddLink} className="row g-2 align-items-end mb-4 p-3 rounded-3 border">
                        <div className="col-md-6">
                            <label className="form-label fw-semibold small mb-1">Agregar / Actualizar Proveedor</label>
                            <select
                                className="form-select form-select-sm"
                                value={selectedProviderId}
                                onChange={(e) => setSelectedProviderId(e.target.value)}
                            >
                                <option value="">Seleccionar proveedor...</option>
                                {providers.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.empresa}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="col-md-3">
                            <label className="form-label fw-semibold small mb-1">Precio Compra</label>
                            <div className="input-group input-group-sm">
                                <span className="input-group-text">$</span>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    className="form-control"
                                    placeholder="0.00"
                                    value={precioCompra}
                                    onChange={(e) => setPrecioCompra(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="col-md-3">
                            <button
                                type="submit"
                                className="btn btn-sm btn-primary rounded-pill w-100"
                                disabled={saving}
                            >
                                <i className="bi bi-plus-lg me-1"></i>
                                {saving ? 'Guardando...' : 'Guardar Relación'}
                            </button>
                        </div>
                    </form>

                    {loading ? (
                        <div className="text-center py-4">
                            <div className="spinner-border text-primary" role="status"></div>
                        </div>
                    ) : (
                        <div className="table-responsive rounded-3 border">
                            <table className="table table-hover align-middle mb-0">
                                <thead>
                                    <tr>
                                        <th className="text-center" style={{ width: 60 }}>#</th>
                                        <th>Empresa</th>
                                        <th>Teléfono</th>
                                        <th className="text-end">Precio Compra</th>
                                        <th className="text-center">Descuento</th>
                                        <th className="text-center" style={{ width: 90 }}>Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {links.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="text-center py-4 text-muted">
                                                Este producto aún no tiene proveedores asociados.
                                            </td>
                                        </tr>
                                    ) : (
                                        links.map((item, idx) => (
                                            <tr key={item.prov_pro_id || item.proveedor_id}>
                                                <td className="text-center text-muted small">{idx + 1}</td>
                                                <td className="fw-semibold">{item.empresa}</td>
                                                <td className="small text-muted">{item.num_tel_empresa || '-'}</td>
                                                <td className="text-end fw-bold">{formatCurrency(item.precio_compra)}</td>
                                                <td className="text-center">
                                                    <span className="badge bg-info-subtle text-info rounded-pill">
                                                        {item.descuento_empresa || 0}%
                                                    </span>
                                                </td>
                                                <td className="text-center">
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-danger rounded-pill"
                                                        title="Desvincular proveedor"
                                                        onClick={() => handleDeleteLink(item)}
                                                    >
                                                        <i className="bi bi-trash"></i>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <div className="slm-modal-footer justify-content-end">
                    <button type="button" className="btn btn-outline-secondary rounded-pill px-4" onClick={onClose}>
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}
