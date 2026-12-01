import axiosClientApi from '../../../app/api/httpClient';

export const USER_ROLE_OPTIONS = [
    { value: 1, label: 'Master', badgeClass: 'usr-badge-master' },
    { value: 2, label: 'Administrador', badgeClass: 'usr-badge-admin' },
    { value: 3, label: 'Ventas', badgeClass: 'usr-badge-ventas' },
    { value: 4, label: 'Almacén', badgeClass: 'usr-badge-almacen' },
    { value: 5, label: 'STAFF', badgeClass: 'usr-badge-staff' },
    { value: 6, label: 'Chofer', badgeClass: 'usr-badge-chofer' },
    { value: 7, label: 'Contabilidad', badgeClass: 'usr-badge-contabilidad' },
];

export const getRoleMeta = (tipoUsuario) => {
    const found = USER_ROLE_OPTIONS.find((r) => r.value === Number(tipoUsuario));
    return found || { value: Number(tipoUsuario) || 0, label: 'Sin Especificar', badgeClass: 'usr-badge-default' };
};

export const getUsersService = async ({ search, tipo_usuario, status, page = 1, limit = 15 } = {}) => {
    const params = { page, limit };
    if (search && String(search).trim()) {
        params.search = String(search).trim();
    }
    if (tipo_usuario !== '' && tipo_usuario !== null && tipo_usuario !== undefined) {
        params.tipo_usuario = tipo_usuario;
    }
    if (status !== '' && status !== null && status !== undefined) {
        params.status = status;
    }
    const { data } = await axiosClientApi.doGet('/users', { params });
    return data;
};

export const getUserAreasService = async () => {
    const { data } = await axiosClientApi.doGet('/users/areas');
    return data;
};

export const createUserService = async (payload) => {
    const { data } = await axiosClientApi.doPost('/users', payload);
    return data;
};

export const updateUserService = async (id, payload) => {
    const { data } = await axiosClientApi.doPut(`/users/${id}`, payload);
    return data;
};

export const toggleUserStatusService = async (id, status) => {
    const { data } = await axiosClientApi.doPut(`/users/${id}/status`, { status });
    return data;
};

export const deleteUserService = async (id) => {
    const { data } = await axiosClientApi.doDelete(`/users/${id}`);
    return data;
};

export const getAllPermissionsService = async () => {
    const { data } = await axiosClientApi.doGet('/users/permissions');
    return data;
};

export const getUserPermissionsService = async (id) => {
    const { data } = await axiosClientApi.doGet(`/users/${id}/permissions`);
    return data;
};

export const syncUserPermissionsService = async (id, permissions) => {
    const { data } = await axiosClientApi.doPut(`/users/${id}/permissions`, { permissions });
    return data;
};
