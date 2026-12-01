import axiosClientApi from '../../../app/api/httpClient';

const rawUrl = process.env.REACT_APP_SERVER_URL || 'http://localhost:3000/api';
const API_BASE_URL = rawUrl.endsWith('/api')
    ? rawUrl
    : `${rawUrl.replace(/\/+$/, '')}/api`;

export const LEGACY_COMPROBANTE_BASE_URL =
    'https://sobre-la-mesa.com/images/comprobantes/';

export const INCOME_STATUS_OPTIONS = [
    { value: '', label: 'Todos los estatus' },
    { value: 'approved', label: 'Aprobado' },
    { value: 'pending', label: 'En espera' },
    { value: 'rejected', label: 'Rechazado' },
];

export const INCOME_TYPE_OPTIONS = [
    { value: '', label: 'Todos los tipos' },
    { value: 'Abono', label: 'Anticipo / Abono' },
    { value: 'Deposito', label: 'Depósito' },
    { value: 'Devolucion', label: 'Devolución' },
    { value: 'Deuda', label: 'Nota de pérdida / Deuda' },
];

export const FORMA_PAGO_OPTIONS = [
    { value: '', label: 'Todos los métodos' },
    { value: '1', label: 'Efectivo' },
    { value: '2', label: 'Transferencia' },
    { value: '3', label: 'Crédito' },
    { value: '0', label: 'Sin especificar' },
];

export const getIncomeEvidenceUrl = (item) => {
    const file = item?.comprobante ? String(item.comprobante).trim() : '';
    if (!file || file === 'default_vacio-min.png') return null;
    if (item.comprobante_local) {
        return `${API_BASE_URL}/income/evidence/${encodeURIComponent(file)}`;
    }
    return `${LEGACY_COMPROBANTE_BASE_URL}${encodeURIComponent(file)}`;
};

export const isPdfEvidence = (filename) => {
    if (!filename) return false;
    return String(filename).trim().toLowerCase().endsWith('.pdf');
};

export const formatCurrencyMXN = (value) => {
    const num = Number(value);
    const safe = Number.isFinite(num) ? num : 0;
    return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(safe);
};

export const formatDateShortES = (raw) => {
    if (!raw) return '-';
    const str = String(raw).trim();
    const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch) {
        const [, y, m, d] = ymdMatch;
        const dt = new Date(Number(y), Number(m) - 1, Number(d));
        if (!Number.isNaN(dt.getTime())) {
            return dt.toLocaleDateString('es-MX', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            });
        }
    }
    const dt = new Date(str);
    if (!Number.isNaN(dt.getTime())) {
        return dt.toLocaleDateString('es-MX', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    }
    return str;
};

export const formatDateTimeES = (raw) => {
    if (!raw) return '-';
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return String(raw);
    return dt.toLocaleString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

export const getIncomesService = async (params) => {
    const { data } = await axiosClientApi.doGet('/income', { params });
    return data;
};

export const getIncomeByIdService = async (id) => {
    const { data } = await axiosClientApi.doGet(`/income/${id}`);
    return data;
};

export const createIncomeService = async (payload) => {
    const { data } = await axiosClientApi.doPost('/income', payload);
    return data;
};

export const updateIncomeService = async (id, payload) => {
    const { data } = await axiosClientApi.doPut(`/income/${id}`, payload);
    return data;
};

export const authorizeIncomeService = async (id) => {
    const { data } = await axiosClientApi.doPost(`/income/${id}/authorize`, {});
    return data;
};

export const rejectIncomeService = async (id, reason) => {
    const { data } = await axiosClientApi.doPost(`/income/${id}/reject`, {
        reason: reason || undefined,
    });
    return data;
};

export const deleteIncomeService = async (id) => {
    const { data } = await axiosClientApi.doDelete(`/income/${id}`);
    return data;
};

export const exportIncomesCsvService = async (params) => {
    const response = await axiosClientApi.doGet('/income/export', {
        params,
        responseType: 'blob',
    });
    const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    const today = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `ingresos_${today}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
};
