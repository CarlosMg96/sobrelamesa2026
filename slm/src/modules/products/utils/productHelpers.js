const rawUrl = process.env.REACT_APP_SERVER_URL || 'http://localhost:3000/api';
export const API_BASE_URL = rawUrl.endsWith('/api') ? rawUrl : `${rawUrl.replace(/\/+$/, '')}/api`;

export const LEGACY_PRODUCT_IMAGES_BASE = 'https://sobre-la-mesa.com/images/productos';

export const getProductImageUrl = (imagen) => {
    if (!imagen || imagen === 'default.png') return null;
    return `${LEGACY_PRODUCT_IMAGES_BASE}/${imagen}`;
};

export const getLocalProductImageUrl = (imagen) => {
    if (!imagen || imagen === 'default.png') return null;
    return `${API_BASE_URL}/products/images/${encodeURIComponent(imagen)}`;
};

export const handleProductImageError = (e, imagen) => {
    const img = e.currentTarget;
    if (!img.dataset.triedLocal && imagen && imagen !== 'default.png') {
        img.dataset.triedLocal = '1';
        img.src = getLocalProductImageUrl(imagen);
        return;
    }
    img.onerror = null;
    img.src = 'https://placehold.co/80x80?text=SLM';
};

export const formatCurrency = (value) => {
    const num = Number(value) || 0;
    return `$${num.toLocaleString('es-MX', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

export const formatInteger = (value) => {
    const num = Number(value) || 0;
    return num.toLocaleString('es-MX');
};

export const formatDateTimeES = (dateStr) => {
    if (!dateStr) return '-';
    try {
        const normalized = String(dateStr).replace(' ', 'T');
        const d = new Date(normalized);
        if (Number.isNaN(d.getTime())) return String(dateStr);
        return d.toLocaleString('es-MX', {
            year: 'numeric',
            month: 'short',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return String(dateStr);
    }
};

export const STOCK_MOVEMENT_OPTIONS = [
    { value: 1, label: 'Compra / Ingreso' },
    { value: 2, label: 'Pérdida Interna / Baja' },
    { value: 5, label: 'Actualización / Conteo Físico' },
];

export const STOCK_MOVEMENT_LABELS = {
    1: { label: 'Compra', badgeClass: 'bg-success-subtle text-success' },
    2: { label: 'Pérdida Interna', badgeClass: 'bg-danger-subtle text-danger' },
    3: { label: 'Pérdida Evento', badgeClass: 'bg-warning-subtle text-warning' },
    5: { label: 'Actualización', badgeClass: 'bg-info-subtle text-info' },
};

export const COMPANY_PAYMENT_METHODS = [
    { value: 1, label: 'Muestra' },
    { value: 2, label: 'Contra Entrega' },
    { value: 3, label: 'Con Anticipo' },
    { value: 4, label: 'Con Crédito' },
    { value: 5, label: 'De Contado' },
    { value: 6, label: 'Con Transferencia' },
];

export const COMPANY_TYPES = [
    { value: 0, label: 'Sin especificar' },
    { value: 1, label: 'Agencia' },
    { value: 2, label: 'Banquetera' },
    { value: 3, label: 'Casa Productora' },
    { value: 4, label: 'Floristas' },
    { value: 5, label: 'Rentals' },
    { value: 6, label: 'Venue / Hotel' },
    { value: 7, label: 'Planner' },
    { value: 8, label: 'Mobiliario' },
    { value: 9, label: 'Empresa' },
    { value: 10, label: 'Particular' },
    { value: 11, label: 'Otros' },
];

export const COMPANY_CAP_TYPES = [
    { value: 1, label: 'Proveedor' },
    { value: 2, label: 'Alianza' },
    { value: 3, label: 'Cliente' },
    { value: 12, label: 'Alianza - Proveedor' },
    { value: 13, label: 'Proveedor - Cliente' },
    { value: 23, label: 'Alianza - Cliente' },
    { value: 123, label: 'Proveedor - Alianza - Cliente' },
];

export const exportProductsToCsv = (products) => {
    const headers = [
        'ID',
        'Clave',
        'Producto',
        'Medidas',
        'Categoría',
        'Subcategoría',
        'Stock',
        'Precio Renta',
        'Precio Reposición',
        'Reparación',
        'Días Mantenimiento',
        'Costo',
        'Costo sin IVA',
        'Depósito Garantía',
    ];

    const escapeCell = (val) => {
        const str = val == null ? '' : String(val);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };

    const rows = (products || []).map((p) =>
        [
            p.id,
            p.clave || '',
            p.producto || '',
            p.medidas || '',
            p.categoria || '',
            p.sub_categoria || '',
            p.stock ?? 0,
            p.precio_renta ?? 0,
            p.precio_reposicion ?? 0,
            p.reparacion ?? 0,
            p.dias_mantenimiento ?? 0,
            p.costo ?? 0,
            p.costo_sin_iva ?? 0,
            p.deposito_garantia ?? 0,
        ]
            .map(escapeCell)
            .join(',')
    );

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const today = new Date().toISOString().slice(0, 10);
    link.setAttribute('download', `catalogo_productos_${today}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};
