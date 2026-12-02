import axiosClientApi from '../../../app/api/httpClient'

export const getEventsListService = async (params) => {
    try {
        const { data } = await axiosClientApi.doGet('/events/v1/list', {params})
        return data
    } catch (error) {
        console.error('Error en getEventsService:', error)
        throw error
    }
};

export const getSolversService = async () => {
    try {
        const { data } = await axiosClientApi.doGet('/events/v1/solvers')
        return data
    } catch (error) {
        console.error('Error en getSolversService:', error)
        throw error
    }
};

export const getCalendarEventsService = async (params) => {
    try {
        const { data } = await axiosClientApi.doGet('/events/v1/calendar', { params });
        return data;
    } catch (error) {
        console.error('Error en getCalendarEventsService:', error);
        throw error;
    }
};

export const addCommentService = async (commentData) => {
    try {
        const { data } = await axiosClientApi.doPost('/events/v1/comment', commentData);
        return data;
    } catch (error) {
        console.error('Error en addCommentService:', error);
        throw error;
    }
};

export const getCatalogsService = async () => {
    try {
        const { data } = await axiosClientApi.doGet('/events/v1/catalogs');
        return data;
    } catch (error) {
        console.error('Error en getCatalogsService:', error);
        throw error;
    }
};

export const getEventDetailService = async (id) => {
    try {
        const { data } = await axiosClientApi.doGet(`/events/v1/event/${id}?full=true`);
        return data;
    } catch (error) {
        console.error('Error en getEventDetailService:', error);
        throw error;
    }
};

export const saveQuoteService = async (payload) => {
    try {
        const { data } = await axiosClientApi.doPost('/events/v1/save-quote', payload);
        return data;
    } catch (error) {
        console.error('Error en saveQuoteService:', error);
        throw error;
    }
};

export const authorizeStockProductService = async (password) => {
    try {
        const { data } = await axiosClientApi.doPost('/events/v1/authorize-stock-product', { password });
        return data;
    } catch (error) {
        console.error('Error en authorizeStockProductService:', error);
        throw error;
    }
};

export const createQuickClientService = async (payload) => {
    try {
        const { data } = await axiosClientApi.doPost('/events/v1/client', payload);
        return data;
    } catch (error) {
        console.error('Error en createQuickClientService:', error);
        throw error;
    }
};

export const createQuickCompanyService = async (payload) => {
    try {
        const { data } = await axiosClientApi.doPost('/events/v1/company', payload);
        return data;
    } catch (error) {
        console.error('Error en createQuickCompanyService:', error);
        throw error;
    }
};

export const createQuickPlaceService = async (payload) => {
    try {
        const { data } = await axiosClientApi.doPost('/events/v1/place', payload);
        return data;
    } catch (error) {
        console.error('Error en createQuickPlaceService:', error);
        throw error;
    }
};

export const deleteCommentService = async (commentId) => {
    try {
        const { data } = await axiosClientApi.doDelete(`/events/v1/comment/${commentId}`);
        return data;
    } catch (error) {
        console.error('Error en deleteCommentService:', error);
        throw error;
    }
};

export const authorizeEventService = async (eventId) => {
    try {
        const { data } = await axiosClientApi.doPost(`/events/v1/event/${eventId}/authorize`, {});
        return data;
    } catch (error) {
        console.error('Error en authorizeEventService:', error);
        throw error;
    }
};

export const confirmEventService = async (eventId) => {
    try {
        const { data } = await axiosClientApi.doPost(`/events/v1/event/${eventId}/confirm`, {});
        return data;
    } catch (error) {
        console.error('Error en confirmEventService:', error);
        throw error;
    }
};

export const cancelEventService = async (eventId) => {
    try {
        const { data } = await axiosClientApi.doPost(`/events/v1/event/${eventId}/cancel`, {});
        return data;
    } catch (error) {
        console.error('Error en cancelEventService:', error);
        throw error;
    }
};

export const uncancelEventService = async (eventId) => {
    try {
        const { data } = await axiosClientApi.doPost(`/events/v1/event/${eventId}/uncancel`, {});
        return data;
    } catch (error) {
        console.error('Error en uncancelEventService:', error);
        throw error;
    }
};

export const duplicateEventService = async (eventId) => {
    try {
        const { data } = await axiosClientApi.doPost(`/events/v1/event/${eventId}/duplicate`, {});
        return data;
    } catch (error) {
        console.error('Error en duplicateEventService:', error);
        throw error;
    }
};

export const completeEventService = async (eventId) => {
    try {
        const { data } = await axiosClientApi.doPost(`/events/v1/event/${eventId}/complete`, {});
        return data;
    } catch (error) {
        console.error('Error en completeEventService:', error);
        throw error;
    }
};

export const updateDeliveryStatusService = async (eventId, status) => {
    try {
        const { data } = await axiosClientApi.doPut(`/events/v1/event/${eventId}/delivery-status`, { status });
        return data;
    } catch (error) {
        console.error('Error en updateDeliveryStatusService:', error);
        throw error;
    }
};

export const getLossNoteService = async (eventId) => {
    try {
        const { data } = await axiosClientApi.doGet(`/events/v1/event/${eventId}/loss-note`);
        return data;
    } catch (error) {
        console.error('Error en getLossNoteService:', error);
        throw error;
    }
};

export const updateQuantityReceivedService = async (eventId, payload) => {
    try {
        const { data } = await axiosClientApi.doPut(`/events/v1/event/${eventId}/loss-note/received`, payload);
        return data;
    } catch (error) {
        console.error('Error en updateQuantityReceivedService:', error);
        throw error;
    }
};

export const getEventPaymentsService = async (eventId) => {
    try {
        const { data } = await axiosClientApi.doGet(`/events/v1/event/${eventId}/payments`);
        return data;
    } catch (error) {
        console.error('Error en getEventPaymentsService:', error);
        throw error;
    }
};

export const changePaymentStatusService = async (eventId, payload) => {
    try {
        const { data } = await axiosClientApi.doPost(`/events/v1/event/${eventId}/payments/status`, payload);
        return data;
    } catch (error) {
        console.error('Error en changePaymentStatusService:', error);
        throw error;
    }
};

export const updatePaymentConfigService = async (eventId, payload) => {
    try {
        const { data } = await axiosClientApi.doPut(`/events/v1/event/${eventId}/payment-config`, payload);
        return data;
    } catch (error) {
        console.error('Error en updatePaymentConfigService:', error);
        throw error;
    }
};

export const addPaymentService = async (eventId, payload) => {
    try {
        const { data } = await axiosClientApi.doPost(`/events/v1/event/${eventId}/payments`, payload);
        return data;
    } catch (error) {
        console.error('Error en addPaymentService:', error);
        throw error;
    }
};

export const deleteIncomeService = async (ingresoId) => {
    try {
        const { data } = await axiosClientApi.doDelete(`/events/v1/payments/${ingresoId}`);
        return data;
    } catch (error) {
        console.error('Error en deleteIncomeService:', error);
        throw error;
    }
};

export const getPaymentEvidenceUrl = (filename) => {
    if (!filename) return '';
    const rawUrl = process.env.REACT_APP_SERVER_URL || 'http://localhost:3000/api';
    const baseUrl = rawUrl.endsWith('/api') ? rawUrl : `${rawUrl.replace(/\/+$/, '')}/api`;
    return `${baseUrl}/events/v1/payment-evidence/${encodeURIComponent(filename)}`;
};
