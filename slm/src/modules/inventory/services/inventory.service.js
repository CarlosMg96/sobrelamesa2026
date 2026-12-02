import axiosClientApi from '../../../app/api/httpClient';

export const PRODUCT_IMAGE_BASE_URL = 'https://sobre-la-mesa.com/images/productos/';

export const getProductImageUrl = (imagen) => {
    const file = imagen && String(imagen).trim() ? String(imagen).trim() : 'default.png';
    return `${PRODUCT_IMAGE_BASE_URL}${file}`;
};

// --- Inventario general / por rango / notas de pérdida ---

export const getInventoryRangeService = async (startDate, endDate) => {
    const { data } = await axiosClientApi.doGet('/inventory/range', {
        params: { startDate, endDate },
    });
    return data;
};

export const getInventoryAllService = async (search) => {
    const { data } = await axiosClientApi.doGet('/inventory/all', {
        params: search ? { search } : undefined,
    });
    return data;
};

export const getProductEventsService = async ({ productoId, startDate, endDate }) => {
    const params = { productoId };
    if (startDate && endDate) {
        params.startDate = startDate;
        params.endDate = endDate;
    }
    const { data } = await axiosClientApi.doGet('/inventory/product-events', { params });
    return data;
};

export const getLossNoteProductsService = async (eventId) => {
    const { data } = await axiosClientApi.doGet('/inventory/loss-note-products', {
        params: { eventId },
    });
    return data;
};

export const getLossNoteReportService = async (eventId) => {
    const { data } = await axiosClientApi.doGet('/inventory/loss-note-report', {
        params: { eventId },
    });
    return data;
};

// --- Inventario por día ---

export const getInventoryDayCategoriesService = async () => {
    const { data } = await axiosClientApi.doGet('/inventory/day/categories');
    return data;
};

export const getInventoryDayMatrixService = async ({ startDate, days, categoria, q, maintenance }) => {
    const params = {
        start_date: startDate,
        days,
        maintenance: maintenance ? '1' : '0',
    };
    if (categoria !== '' && categoria !== null && categoria !== undefined) {
        params.categoria = categoria;
    }
    if (q && q.trim()) {
        params.q = q.trim();
    }
    const { data } = await axiosClientApi.doGet('/inventory/day/data', { params });
    return data;
};

export const getInventoryDayDetailService = async ({ date, categoria, q, maintenance }) => {
    const params = {
        date,
        maintenance: maintenance ? '1' : '0',
    };
    if (categoria !== '' && categoria !== null && categoria !== undefined) {
        params.categoria = categoria;
    }
    if (q && q.trim()) {
        params.q = q.trim();
    }
    const { data } = await axiosClientApi.doGet('/inventory/day/detail', { params });
    return data;
};

export const getInventoryDayEventDetailService = async (eventId) => {
    const { data } = await axiosClientApi.doGet(`/inventory/day/event/${eventId}`);
    return data;
};

export const getInventoryMaintenanceInfoService = async () => {
    const { data } = await axiosClientApi.doGet('/inventory/day/maintenance');
    return data;
};
