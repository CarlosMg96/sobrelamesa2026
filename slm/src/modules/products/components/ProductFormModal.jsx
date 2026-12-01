import React, { useEffect, useState } from 'react';
import {
    createProductService,
    getProductByIdService,
    getProviderProductPriceService,
    updateProductService,
    uploadProductImageService,
} from '../services/products.service';
import { showToast } from '../../../shared/utils/alerts';
import {
    formatCurrency,
    getProductImageUrl,
    handleProductImageError,
} from '../utils/productHelpers';

const INITIAL_FORM = {
    clave: '',
    producto: '',
    categoria_producto_id: '',
    subcategoria_id: '',
    medidas: '',
    precio_renta: '',
    precio_reposicion: '',
    reparacion: '',
    dias_mantenimiento: '',
    costo: '',
    costo_sin_iva: '',
    deposito_garantia: '',
    stock: '0',
    imagen: 'default.png',
};

export default function ProductFormModal({
    isOpen,
    onClose,
    productId,
    categories = [],
    subcategories = [],
    providers = [],
    onSaved,
}) {
    const isEdit = Boolean(productId);
    const [form, setForm] = useState(INITIAL_FORM);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [saving, setSaving] = useState(false);

    // Image state
    const [imageFile, setImageFile] = useState(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState(null);

    // Multi-provider state
    const [selectedProviderId, setSelectedProviderId] = useState('');
    const [purchasePrice, setPurchasePrice] = useState('');
    const [providerDiscount, setProviderDiscount] = useState(0);
    const [linkedProviders, setLinkedProviders] = useState([]);

    useEffect(() => {
        if (!isOpen) return;

        setImageFile(null);
        setImagePreviewUrl(null);
        setSelectedProviderId('');
        setPurchasePrice('');
        setProviderDiscount(0);

        if (!productId) {
            setForm(INITIAL_FORM);
            setLinkedProviders([]);
            return;
        }

        let cancelled = false;
        const loadProduct = async () => {
            setLoadingDetail(true);
            try {
                const res = await getProductByIdService(productId);
                if (!cancelled && res?.data) {
                    const p = res.data;
                    setForm({
                        clave: p.clave || '',
                        producto: p.producto || '',
                        categoria_producto_id: p.categoria_producto_id ? String(p.categoria_producto_id) : '',
                        subcategoria_id: p.subcategoria_id ? String(p.subcategoria_id) : '',
                        medidas: p.medidas || '',
                        precio_renta: p.precio_renta != null ? String(p.precio_renta) : '0',
                        precio_reposicion: p.precio_reposicion != null ? String(p.precio_reposicion) : '0',
                        reparacion: p.reparacion != null ? String(p.reparacion) : '0',
                        dias_mantenimiento: p.dias_mantenimiento != null ? String(p.dias_mantenimiento) : '0',
                        costo: p.costo != null ? String(p.costo) : '0',
                        costo_sin_iva: p.costo_sin_iva != null ? String(p.costo_sin_iva) : '0',
                        deposito_garantia: p.deposito_garantia != null ? String(p.deposito_garantia) : '0',
                        stock: p.stock != null ? String(p.stock) : '0',
                        imagen: p.imagen || 'default.png',
                    });
                    setLinkedProviders(
                        (p.proveedores || []).map((pr) => ({
                            proveedor_id: Number(pr.proveedor_id),
                            empresa: pr.empresa || `Proveedor #${pr.proveedor_id}`,
                            precio_compra: Number(pr.precio_compra) || 0,
                            descuento_empresa: Number(pr.descuento_empresa) || 0,
                        }))
                    );
                }
            } catch (err) {
                console.error('Error cargando producto:', err);
                showToast('No se pudo cargar la información del producto', 'error');
            } finally {
                if (!cancelled) setLoadingDetail(false);
            }
        };
        loadProduct();
        return () => {
            cancelled = true;
        };
    }, [isOpen, productId]);

    useEffect(() => {
        return () => {
            if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
                URL.revokeObjectURL(imagePreviewUrl);
            }
        };
    }, [imagePreviewUrl]);

    if (!isOpen) return null;

    const handleChange = (field, value) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(imagePreviewUrl);
        }
        setImageFile(file);
        setImagePreviewUrl(URL.createObjectURL(file));
    };

    const handleClearImage = () => {
        if (imagePreviewUrl && imagePreviewUrl.startsWith('blob:')) {
            URL.revokeObjectURL(imagePreviewUrl);
        }
        setImageFile(null);
        setImagePreviewUrl(null);
        setForm((prev) => ({ ...prev, imagen: 'default.png' }));
    };

    const handleProviderSelect = async (provIdStr) => {
        setSelectedProviderId(provIdStr);
        const provId = Number(provIdStr);
        if (!provId) {
            setPurchasePrice('');
            setProviderDiscount(0);
            return;
        }
        const localProv = providers.find((p) => Number(p.id) === provId);
        setProviderDiscount(Number(localProv?.descuento_empresa) || 0);

        const existingLocal = linkedProviders.find((p) => Number(p.proveedor_id) === provId);
        if (existingLocal) {
            setPurchasePrice(String(existingLocal.precio_compra));
        } else if (productId) {
            try {
                const res = await getProviderProductPriceService(productId, provId);
                if (res?.data) {
                    setPurchasePrice(res.data.precio_compra != null ? String(res.data.precio_compra) : '');
                    setProviderDiscount(Number(res.data.descuento_empresa) || 0);
                }
            } catch {
                setPurchasePrice('');
            }
        } else {
            setPurchasePrice('');
        }
    };

    const handleAddProviderToList = () => {
        const provId = Number(selectedProviderId);
        if (!provId) {
            showToast('Selecciona un proveedor primero', 'warning');
            return;
        }
        const provObj = providers.find((p) => Number(p.id) === provId);
        const priceNum = Number(purchasePrice) || 0;

        setLinkedProviders((prev) => {
            const exists = prev.some((item) => Number(item.proveedor_id) === provId);
            if (exists) {
                return prev.map((item) =>
                    Number(item.proveedor_id) === provId
                        ? { ...item, precio_compra: priceNum }
                        : item
                );
            }
            return [
                ...prev,
                {
                    proveedor_id: provId,
                    empresa: provObj?.empresa || `Proveedor #${provId}`,
                    precio_compra: priceNum,
                    descuento_empresa: Number(provObj?.descuento_empresa) || providerDiscount || 0,
                },
            ];
        });
        setSelectedProviderId('');
        setPurchasePrice('');
        setProviderDiscount(0);
    };

    const handleRemoveProviderFromList = (provId) => {
        setLinkedProviders((prev) => prev.filter((item) => Number(item.proveedor_id) !== Number(provId)));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.producto.trim()) {
            showToast('El nombre del producto es obligatorio', 'warning');
            return;
        }
        if (!form.categoria_producto_id) {
            showToast('Selecciona una categoría', 'warning');
            return;
        }

        // If user selected a provider in the dropdown without clicking "+", include it
        let finalProviders = [...linkedProviders];
        if (Number(selectedProviderId) > 0) {
            const pid = Number(selectedProviderId);
            const price = Number(purchasePrice) || 0;
            const idx = finalProviders.findIndex((p) => Number(p.proveedor_id) === pid);
            if (idx >= 0) {
                finalProviders[idx] = { ...finalProviders[idx], precio_compra: price };
            } else {
                finalProviders.push({ proveedor_id: pid, precio_compra: price });
            }
        }

        const payload = {
            clave: form.clave.trim() || null,
            producto: form.producto.trim(),
            categoria_producto_id: Number(form.categoria_producto_id),
            subcategoria_id: Number(form.subcategoria_id) || 0,
            medidas: form.medidas.trim() || null,
            precio_renta: Number(form.precio_renta) || 0,
            precio_reposicion: Number(form.precio_reposicion) || 0,
            reparacion: Number(form.reparacion) || 0,
            dias_mantenimiento: Number(form.dias_mantenimiento) || 0,
            costo: Number(form.costo) || 0,
            costo_sin_iva: Number(form.costo_sin_iva) || 0,
            deposito_garantia: Number(form.deposito_garantia) || 0,
            imagen: form.imagen || 'default.png',
            list_proveedores: finalProviders.map((p) => ({
                proveedor_id: Number(p.proveedor_id),
                precio_compra: Number(p.precio_compra) || 0,
            })),
        };

        if (!isEdit) {
            payload.stock = Number(form.stock) || 0;
        }

        setSaving(true);
        try {
            let savedProductId = productId;
            if (isEdit) {
                await updateProductService(productId, payload);
            } else {
                const res = await createProductService(payload);
                savedProductId = res?.data?.id;
            }

            if (imageFile && savedProductId) {
                await uploadProductImageService(savedProductId, imageFile, isEdit ? 'edit' : 'create');
            }

            showToast(isEdit ? 'Producto actualizado correctamente' : 'Producto registrado correctamente', 'success');
            if (onSaved) onSaved();
            onClose();
        } catch (err) {
            console.error('Error guardando producto:', err);
            const msg = err?.response?.data?.message || err?.message || 'Error al guardar el producto';
            showToast(msg, 'error');
        } finally {
            setSaving(false);
        }
    };

    const existingImgUrl = getProductImageUrl(form.imagen);

    return (
        <div className="slm-modal-backdrop" onClick={onClose}>
            <div className="slm-modal-box slm-modal-xl" onClick={(e) => e.stopPropagation()}>
                <div className="slm-modal-header">
                    <div className="d-flex align-items-center gap-3">
                        <div
                            className="rounded-circle bg-primary bg-opacity-10 text-primary d-flex align-items-center justify-content-center"
                            style={{ width: 42, height: 42 }}
                        >
                            <i className="bi bi-box-seam fs-5"></i>
                        </div>
                        <div>
                            <h5 className="fw-bold mb-0">{isEdit ? 'Editar Producto' : 'Nuevo Producto'}</h5>
                            <small className="text-muted">
                                {isEdit
                                    ? 'Modifica los datos y tarifas del producto seleccionado'
                                    : 'Completa los campos para registrar un nuevo producto en el catálogo'}
                            </small>
                        </div>
                    </div>
                    <button type="button" className="btn-close" aria-label="Cerrar" onClick={onClose}></button>
                </div>

                <form onSubmit={handleSubmit} className="d-flex flex-column" style={{ minHeight: 0, flex: 1 }}>
                    <div className="slm-modal-body">
                        {loadingDetail ? (
                            <div className="text-center py-5">
                                <div className="spinner-border text-primary" role="status"></div>
                                <p className="text-muted small mt-2">Cargando datos del producto...</p>
                            </div>
                        ) : (
                            <div className="row g-3">
                                {/* Columna izquierda */}
                                <div className="col-lg-8">
                                    {/* Información General */}
                                    <div className="slm-modal-section-card">
                                        <div className="slm-modal-section-header">
                                            <span>
                                                <i className="bi bi-info-circle text-primary me-2"></i>
                                                Información General
                                            </span>
                                        </div>
                                        <div className="p-3">
                                            <div className="row g-3">
                                                <div className="col-md-4">
                                                    <label className="form-label fw-semibold small mb-1">Clave / SKU</label>
                                                    <input
                                                        type="text"
                                                        className="form-control form-control-sm"
                                                        placeholder="Ej. ALTMM"
                                                        value={form.clave}
                                                        onChange={(e) => handleChange('clave', e.target.value)}
                                                    />
                                                </div>
                                                <div className="col-md-8">
                                                    <label className="form-label fw-semibold small mb-1">
                                                        Nombre del Producto <span className="text-danger">*</span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        className="form-control form-control-sm"
                                                        placeholder="Ej. ALTURA METÁLICA MEDIANA"
                                                        value={form.producto}
                                                        onChange={(e) => handleChange('producto', e.target.value)}
                                                        required
                                                    />
                                                </div>
                                                <div className="col-md-4">
                                                    <label className="form-label fw-semibold small mb-1">
                                                        Categoría <span className="text-danger">*</span>
                                                    </label>
                                                    <select
                                                        className="form-select form-select-sm"
                                                        value={form.categoria_producto_id}
                                                        onChange={(e) => handleChange('categoria_producto_id', e.target.value)}
                                                        required
                                                    >
                                                        <option value="">Seleccione Categoría</option>
                                                        {categories.map((c) => (
                                                            <option key={c.id} value={c.id}>
                                                                {c.categoria}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div className="col-md-4">
                                                    <label className="form-label fw-semibold small mb-1">Subcategoría</label>
                                                    <select
                                                        className="form-select form-select-sm"
                                                        value={form.subcategoria_id}
                                                        onChange={(e) => handleChange('subcategoria_id', e.target.value)}
                                                    >
                                                        <option value="0">Sin Subcategoría</option>
                                                        {subcategories.map((sc) => (
                                                            <option key={sc.id} value={sc.id}>
                                                                {sc.sub_categoria}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div className="col-md-4">
                                                    <label className="form-label fw-semibold small mb-1">Medidas / Dimensiones</label>
                                                    <input
                                                        type="text"
                                                        className="form-control form-control-sm"
                                                        placeholder="Ej. 17.5 x 18 cm"
                                                        value={form.medidas}
                                                        onChange={(e) => handleChange('medidas', e.target.value)}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Precios y Tarifas */}
                                    <div className="slm-modal-section-card">
                                        <div className="slm-modal-section-header">
                                            <span>
                                                <i className="bi bi-currency-dollar text-success me-2"></i>
                                                Precios y Tarifas
                                            </span>
                                        </div>
                                        <div className="p-3">
                                            <div className="row g-3">
                                                <div className="col-md-4">
                                                    <label className="form-label fw-semibold small mb-1">Precio Renta</label>
                                                    <div className="input-group input-group-sm">
                                                        <span className="input-group-text text-success fw-bold">$</span>
                                                        <input
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            className="form-control"
                                                            placeholder="0.00"
                                                            value={form.precio_renta}
                                                            onChange={(e) => handleChange('precio_renta', e.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="col-md-4">
                                                    <label className="form-label fw-semibold small mb-1">Precio Reposición</label>
                                                    <div className="input-group input-group-sm">
                                                        <span className="input-group-text text-danger fw-bold">$</span>
                                                        <input
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            className="form-control"
                                                            placeholder="0.00"
                                                            value={form.precio_reposicion}
                                                            onChange={(e) => handleChange('precio_reposicion', e.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="col-md-4">
                                                    <label className="form-label fw-semibold small mb-1">Reparación</label>
                                                    <div className="input-group input-group-sm">
                                                        <span className="input-group-text">$</span>
                                                        <input
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            className="form-control"
                                                            placeholder="0.00"
                                                            value={form.reparacion}
                                                            onChange={(e) => handleChange('reparacion', e.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="col-md-3">
                                                    <label className="form-label fw-semibold small mb-1">Días Mantenimiento</label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        className="form-control form-control-sm"
                                                        placeholder="0"
                                                        value={form.dias_mantenimiento}
                                                        onChange={(e) => handleChange('dias_mantenimiento', e.target.value)}
                                                    />
                                                </div>
                                                <div className="col-md-3">
                                                    <label className="form-label fw-semibold small mb-1">Costo</label>
                                                    <div className="input-group input-group-sm">
                                                        <span className="input-group-text">$</span>
                                                        <input
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            className="form-control"
                                                            placeholder="0.00"
                                                            value={form.costo}
                                                            onChange={(e) => handleChange('costo', e.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="col-md-3">
                                                    <label className="form-label fw-semibold small mb-1">Costo sin IVA</label>
                                                    <div className="input-group input-group-sm">
                                                        <span className="input-group-text">$</span>
                                                        <input
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            className="form-control"
                                                            placeholder="0.00"
                                                            value={form.costo_sin_iva}
                                                            onChange={(e) => handleChange('costo_sin_iva', e.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="col-md-3">
                                                    <label className="form-label fw-semibold small mb-1">Depósito Garantía</label>
                                                    <div className="input-group input-group-sm">
                                                        <span className="input-group-text">$</span>
                                                        <input
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            className="form-control"
                                                            placeholder="0.00"
                                                            value={form.deposito_garantia}
                                                            onChange={(e) => handleChange('deposito_garantia', e.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Proveedores */}
                                    <div className="slm-modal-section-card mb-0">
                                        <div className="slm-modal-section-header">
                                            <span>
                                                <i className="bi bi-truck text-info me-2"></i>
                                                Proveedores del Producto
                                            </span>
                                        </div>
                                        <div className="p-3">
                                            <div className="row g-2 align-items-end">
                                                <div className="col-md-5">
                                                    <label className="form-label fw-semibold small mb-1">Proveedor</label>
                                                    <select
                                                        className="form-select form-select-sm"
                                                        value={selectedProviderId}
                                                        onChange={(e) => handleProviderSelect(e.target.value)}
                                                    >
                                                        <option value="">Seleccionar Proveedor...</option>
                                                        {providers.map((pr) => (
                                                            <option key={pr.id} value={pr.id}>
                                                                {pr.empresa}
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
                                                            value={purchasePrice}
                                                            onChange={(e) => setPurchasePrice(e.target.value)}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="col-md-2">
                                                    <label className="form-label fw-semibold small mb-1">Desc.</label>
                                                    <div className="input-group input-group-sm">
                                                        <input
                                                            type="text"
                                                            className="form-control"
                                                            readOnly
                                                            value={providerDiscount}
                                                        />
                                                        <span className="input-group-text">%</span>
                                                    </div>
                                                </div>
                                                <div className="col-md-2">
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-outline-primary w-100 rounded-pill"
                                                        onClick={handleAddProviderToList}
                                                    >
                                                        <i className="bi bi-plus-lg me-1"></i>Agregar
                                                    </button>
                                                </div>
                                            </div>

                                            {linkedProviders.length > 0 && (
                                                <div className="mt-3 d-flex flex-wrap gap-2">
                                                    {linkedProviders.map((lp) => (
                                                        <span
                                                            key={lp.proveedor_id}
                                                            className="badge bg-primary-subtle text-primary border border-primary-subtle rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
                                                        >
                                                            <span>
                                                                {lp.empresa} · {formatCurrency(lp.precio_compra)}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                className="btn btn-link text-danger p-0 lh-1"
                                                                onClick={() => handleRemoveProviderFromList(lp.proveedor_id)}
                                                                title="Quitar de la lista"
                                                            >
                                                                <i className="bi bi-x-circle-fill"></i>
                                                            </button>
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Columna derecha */}
                                <div className="col-lg-4">
                                    {/* Imagen */}
                                    <div className="slm-modal-section-card">
                                        <div className="slm-modal-section-header">
                                            <span>
                                                <i className="bi bi-image text-warning me-2"></i>
                                                Imagen del Producto
                                            </span>
                                            {(imagePreviewUrl || existingImgUrl) && (
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-link text-danger p-0 text-decoration-none"
                                                    onClick={handleClearImage}
                                                >
                                                    <i className="bi bi-trash me-1"></i>Quitar
                                                </button>
                                            )}
                                        </div>
                                        <div className="p-3 text-center">
                                            <div className="slm-image-dropzone mb-3">
                                                {imagePreviewUrl ? (
                                                    <img src={imagePreviewUrl} alt="Vista previa" />
                                                ) : existingImgUrl ? (
                                                    <img
                                                        src={existingImgUrl}
                                                        alt={form.producto || 'Producto'}
                                                        onError={(e) => handleProductImageError(e, form.imagen)}
                                                    />
                                                ) : (
                                                    <div className="text-muted">
                                                        <i className="bi bi-cloud-arrow-up fs-1 d-block"></i>
                                                        <small>Sin imagen seleccionada</small>
                                                    </div>
                                                )}
                                            </div>

                                            <label className="btn btn-sm btn-outline-primary rounded-pill w-100">
                                                <i className="bi bi-camera me-1"></i> Seleccionar Imagen
                                                <input
                                                    type="file"
                                                    className="d-none"
                                                    accept="image/jpeg,image/png,image/webp,image/gif"
                                                    onChange={handleFileChange}
                                                />
                                            </label>
                                            <div className="form-text small mt-1">Formatos: JPG, PNG, WEBP, GIF (máx. 10 MB)</div>
                                        </div>
                                    </div>

                                    {/* Stock */}
                                    <div className="slm-modal-section-card mb-0">
                                        <div className="slm-modal-section-header">
                                            <span>
                                                <i className="bi bi-boxes text-primary me-2"></i>
                                                Stock de Inventario
                                            </span>
                                        </div>
                                        <div className="p-3">
                                            <label className="form-label fw-semibold small mb-1">
                                                {isEdit ? 'Stock Actual' : 'Stock Inicial'} <span className="text-danger">*</span>
                                            </label>
                                            <div className="input-group input-group-sm mb-2">
                                                <span className="input-group-text">
                                                    <i className="bi bi-hash"></i>
                                                </span>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    className="form-control fw-bold"
                                                    value={form.stock}
                                                    disabled={isEdit}
                                                    onChange={(e) => handleChange('stock', e.target.value)}
                                                    required={!isEdit}
                                                />
                                                <span className="input-group-text small">unidades</span>
                                            </div>
                                            {isEdit && (
                                                <div className="alert alert-info py-2 px-3 mb-0 small rounded-3 border-0">
                                                    <i className="bi bi-info-circle-fill me-1"></i>
                                                    El stock se ajusta desde la acción <strong>Ajustar Stock</strong> para mantener trazabilidad en el historial.
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="slm-modal-footer">
                        <button type="button" className="btn btn-outline-secondary rounded-pill px-4" onClick={onClose}>
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary rounded-pill px-4 shadow-sm"
                            disabled={saving || loadingDetail}
                        >
                            {saving ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2"></span>
                                    Guardando...
                                </>
                            ) : (
                                <>
                                    <i className="bi bi-check2-circle me-1"></i>
                                    {isEdit ? 'Guardar Cambios' : 'Registrar Producto'}
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
