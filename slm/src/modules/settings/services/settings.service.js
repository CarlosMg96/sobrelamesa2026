import axiosClientApi from '../../../app/api/httpClient';

export const HOLIDAY_ORIGIN_OPTIONS = [
    { value: 'OFICIAL', label: 'Oficial MX' },
    { value: 'PERSONALIZADO', label: 'Personalizado' },
];

export const HOLIDAY_ACTION_OPTIONS = [
    { value: 'ALERTA', label: 'Alerta al cotizar' },
    { value: 'BLOQUEO', label: 'Bloqueo estricto' },
    { value: 'CARGO_EXTRA', label: 'Cargo adicional' },
    { value: 'HORARIO_ESPECIAL', label: 'Horario especial' },
];

export const POLICY_TYPE_OPTIONS = [
    { value: 'Titulo', label: 'Título' },
    { value: 'Subtitulo', label: 'Subtítulo' },
    { value: 'Descripcion', label: 'Descripción' },
];

// =========================================================================
// SUMMARY
// =========================================================================
export const getSettingsSummaryService = async () => {
    const { data } = await axiosClientApi.doGet('/settings/summary');
    return data;
};

// =========================================================================
// HOLIDAYS (dias_feriados)
// =========================================================================
export const getHolidaysService = async (year) => {
    const params = {};
    if (year !== undefined && year !== null && year !== '') {
        params.year = year;
    }
    const { data } = await axiosClientApi.doGet('/settings/holidays', { params });
    return data;
};

export const createHolidayService = async (payload) => {
    const { data } = await axiosClientApi.doPost('/settings/holidays', payload);
    return data;
};

export const updateHolidayService = async (id, payload) => {
    const { data } = await axiosClientApi.doPut(`/settings/holidays/${id}`, payload);
    return data;
};

export const toggleHolidayService = async (id) => {
    const { data } = await axiosClientApi.doPut(`/settings/holidays/${id}/toggle`, {});
    return data;
};

export const deleteHolidayService = async (id) => {
    const { data } = await axiosClientApi.doDelete(`/settings/holidays/${id}`);
    return data;
};

export const seedHolidaysService = async (year) => {
    const { data } = await axiosClientApi.doPost('/settings/holidays/seed', { year });
    return data;
};

// =========================================================================
// POLICIES (politicas)
// =========================================================================
export const getPoliciesService = async (includeInactive = false) => {
    const { data } = await axiosClientApi.doGet('/settings/policies', {
        params: { includeInactive: includeInactive ? 'true' : 'false' },
    });
    return data;
};

export const createPolicyService = async (payload) => {
    const { data } = await axiosClientApi.doPost('/settings/policies', payload);
    return data;
};

export const updatePolicyService = async (id, payload) => {
    const { data } = await axiosClientApi.doPut(`/settings/policies/${id}`, payload);
    return data;
};

export const togglePolicyStatusService = async (id) => {
    const { data } = await axiosClientApi.doPut(`/settings/policies/${id}/status`, {});
    return data;
};

export const deletePolicyService = async (id, permanent = false) => {
    const { data } = await axiosClientApi.doDelete(`/settings/policies/${id}`, {
        permanent: permanent ? 'true' : 'false',
    });
    return data;
};

export const reorderPoliciesService = async (items) => {
    const { data } = await axiosClientApi.doPut('/settings/policies/reorder', { items });
    return data;
};

// =========================================================================
// EVENT TYPES (tipo_evento)
// =========================================================================
export const getEventTypesService = async (includeInactive = true) => {
    const { data } = await axiosClientApi.doGet('/settings/event-types', {
        params: { includeInactive: includeInactive ? 'true' : 'false' },
    });
    return data;
};

export const createEventTypeService = async (payload) => {
    const { data } = await axiosClientApi.doPost('/settings/event-types', payload);
    return data;
};

export const updateEventTypeService = async (id, payload) => {
    const { data } = await axiosClientApi.doPut(`/settings/event-types/${id}`, payload);
    return data;
};

export const toggleEventTypeStatusService = async (id) => {
    const { data } = await axiosClientApi.doPut(`/settings/event-types/${id}/status`, {});
    return data;
};

export const deleteEventTypeService = async (id) => {
    const { data } = await axiosClientApi.doDelete(`/settings/event-types/${id}`);
    return data;
};
