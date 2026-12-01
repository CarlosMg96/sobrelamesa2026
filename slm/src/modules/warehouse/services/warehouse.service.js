import axiosClientApi from '../../../app/api/httpClient';

export const PRODUCT_IMAGE_BASE_URL = 'https://sobre-la-mesa.com/images/productos/';

export const getProductImageUrl = (imagen) => {
    const file = imagen && String(imagen).trim() && imagen !== 'N/A'
        ? String(imagen).trim()
        : 'default.png';
    return `${PRODUCT_IMAGE_BASE_URL}${file}`;
};

export const WAREHOUSE_COLUMNS = [
    {
        key: 'confirmado',
        label: 'Confirmados',
        shortLabel: 'Confirmado',
        icon: 'bi-bookmark-check',
        accent: '#0d6efd',
    },
    {
        key: 'preparacion',
        label: 'En Preparación',
        shortLabel: 'Preparación',
        icon: 'bi-clock-history',
        accent: '#f97316',
    },
    {
        key: 'listos',
        label: 'Listos para Entrega',
        shortLabel: 'Listos',
        icon: 'bi-box2',
        accent: '#0ea5e9',
    },
    {
        key: 'transito',
        label: 'En Tránsito',
        shortLabel: 'En Tránsito',
        icon: 'bi-truck',
        accent: '#ef4444',
    },
    {
        key: 'con_nota',
        label: 'Con Nota',
        shortLabel: 'Con Nota',
        icon: 'bi-exclamation-triangle',
        accent: '#eab308',
    },
    {
        key: 'recibido',
        label: 'Recibido',
        shortLabel: 'Recibido',
        icon: 'bi-check-circle',
        accent: '#16a34a',
    },
];

export const RANGE_PRESETS = [
    { key: 'default', label: '±4 días' },
    { key: 'week', label: 'Esta semana' },
    { key: 'month', label: 'Este mes' },
    { key: 'collected', label: 'Por recolectar' },
    { key: 'all', label: 'Todos' },
];

export const getWarehouseEventsService = async (params = {}) => {
    const queryParams = {};
    if (params.search && params.search.trim()) queryParams.search = params.search.trim();
    if (params.range) queryParams.range = params.range;
    if (params.startDate) queryParams.startDate = params.startDate;
    if (params.endDate) queryParams.endDate = params.endDate;
    if (params.column) queryParams.column = params.column;
    if (params.agenteId) queryParams.agenteId = params.agenteId;

    const { data } = await axiosClientApi.doGet('/warehouse/events', { params: queryParams });
    return data;
};

export const getWarehouseEventDetailService = async (eventId) => {
    const { data } = await axiosClientApi.doGet(`/warehouse/events/${eventId}`);
    return data;
};

export const updateWarehouseColumnService = async (eventId, targetColumn) => {
    const { data } = await axiosClientApi.doPut(`/warehouse/events/${eventId}/column`, {
        targetColumn,
    });
    return data;
};

export const updateStatusEntregaService = async (eventId, statusEntrega) => {
    const { data } = await axiosClientApi.doPut(`/warehouse/events/${eventId}/status-entrega`, {
        statusEntrega,
    });
    return data;
};

export const updateReceivedQuantityService = async (eventId, payload) => {
    const { data } = await axiosClientApi.doPut(`/warehouse/events/${eventId}/items/received`, payload);
    return data;
};

export const confirmProductsReceivedService = async (eventId, items) => {
    const { data } = await axiosClientApi.doPost(`/warehouse/events/${eventId}/confirm-received`, {
        items,
    });
    return data;
};

export const completeWarehouseEventService = async (eventId) => {
    const { data } = await axiosClientApi.doPost(`/warehouse/events/${eventId}/complete`, {});
    return data;
};

export const passToLossNoteService = async (eventId) => {
    const { data } = await axiosClientApi.doPost(`/warehouse/events/${eventId}/loss-note`, {});
    return data;
};

export const saveRemissionSignatureService = async (eventId, firma) => {
    const { data } = await axiosClientApi.doPost(`/warehouse/events/${eventId}/signature`, {
        firma,
    });
    return data;
};

export const fetchSignatureBlobUrlService = async (filename) => {
    const response = await axiosClientApi.doGet(`/warehouse/signatures/${encodeURIComponent(filename)}`, {
        responseType: 'blob',
    });
    return URL.createObjectURL(response.data);
};

export const getInternalCommentsService = async (eventId) => {
    const { data } = await axiosClientApi.doGet(`/warehouse/events/${eventId}/comments`);
    return data;
};

export const createInternalCommentService = async (eventId, comentario) => {
    const { data } = await axiosClientApi.doPost(`/warehouse/events/${eventId}/comments`, {
        comentario,
    });
    return data;
};

export const updateInternalCommentService = async (commentId, comentario) => {
    const { data } = await axiosClientApi.doPut(`/warehouse/comments/${commentId}`, {
        comentario,
    });
    return data;
};

export const deleteInternalCommentService = async (commentId) => {
    const { data } = await axiosClientApi.doDelete(`/warehouse/comments/${commentId}`);
    return data;
};
