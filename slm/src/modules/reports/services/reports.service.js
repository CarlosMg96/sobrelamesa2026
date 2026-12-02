import axiosClientApi from '../../../app/api/httpClient';

const pad2 = (n) => String(n).padStart(2, '0');

export const toYmd = (date) => {
    const y = date.getFullYear();
    const m = pad2(date.getMonth() + 1);
    const d = pad2(date.getDate());
    return `${y}-${m}-${d}`;
};

export const DATE_PRESETS = [
    { key: 'this_month', label: 'Este mes' },
    { key: 'last_month', label: 'Mes pasado' },
    { key: 'last_3_months', label: 'Últimos 3 meses' },
    { key: 'this_year', label: 'Este año' },
    { key: 'custom', label: 'Personalizado' },
];

export const getDateRangeForPreset = (presetKey) => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    switch (presetKey) {
        case 'last_month': {
            const start = new Date(year, month - 1, 1);
            const end = new Date(year, month, 0);
            return { startDate: toYmd(start), endDate: toYmd(end) };
        }
        case 'last_3_months': {
            const start = new Date(year, month - 2, 1);
            const end = new Date(year, month + 1, 0);
            return { startDate: toYmd(start), endDate: toYmd(end) };
        }
        case 'this_year': {
            const start = new Date(year, 0, 1);
            const end = new Date(year, 11, 31);
            return { startDate: toYmd(start), endDate: toYmd(end) };
        }
        case 'this_month':
        default: {
            const start = new Date(year, month, 1);
            const end = new Date(year, month + 1, 0);
            return { startDate: toYmd(start), endDate: toYmd(end) };
        }
    }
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

export const formatNumber = (value) => {
    const num = Number(value);
    const safe = Number.isFinite(num) ? num : 0;
    return new Intl.NumberFormat('es-MX').format(safe);
};

export const formatPercent = (value) => {
    const num = Number(value);
    const safe = Number.isFinite(num) ? num : 0;
    return `${safe.toFixed(1)}%`;
};

export const formatDateShortES = (raw) => {
    if (!raw) return '-';
    const str = String(raw).trim();
    const ymdMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch) {
        const [, y, m, d] = ymdMatch;
        if (y === '0000') return '-';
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
    const dt = new Date(String(raw).replace(' ', 'T'));
    if (Number.isNaN(dt.getTime())) return String(raw);
    return dt.toLocaleString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

export const getEventStatusMeta = (estatus) => {
    const code = Number(estatus);
    switch (code) {
        case 0:
            return { label: 'Cancelado', className: 'rep-badge-danger' };
        case 1:
            return { label: 'Cotizado', className: 'rep-badge-warning' };
        case 2:
            return { label: 'Pagado', className: 'rep-badge-info' };
        case 3:
            return { label: 'Confirmado', className: 'rep-badge-primary' };
        case 4:
            return { label: 'En abonos', className: 'rep-badge-info' };
        case 5:
            return { label: 'Firmado', className: 'rep-badge-primary' };
        case 6:
            return { label: 'Finalizado', className: 'rep-badge-success' };
        default:
            return { label: `Estatus ${code}`, className: 'rep-badge-neutral' };
    }
};

const escapeCsvCell = (value) => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
};

export const exportRowsToCsv = (filename, columns, rows) => {
    if (!Array.isArray(rows) || rows.length === 0) return false;

    const headerLine = columns.map((c) => escapeCsvCell(c.label)).join(',');
    const bodyLines = rows.map((row) =>
        columns
            .map((c) => {
                const raw = typeof c.accessor === 'function' ? c.accessor(row) : row[c.key];
                return escapeCsvCell(raw);
            })
            .join(',')
    );

    const csvContent = '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    return true;
};

// API endpoints (/api/reports/*)
export const getReportsSummaryService = async (params) => {
    const { data } = await axiosClientApi.doGet('/reports/summary', { params });
    return data;
};

export const getSalesBySolverService = async (params) => {
    const { data } = await axiosClientApi.doGet('/reports/sales-by-solver', { params });
    return data;
};

export const getTopProductsService = async (params) => {
    const { data } = await axiosClientApi.doGet('/reports/top-products', { params });
    return data;
};

export const getTopClientsService = async (params) => {
    const { data } = await axiosClientApi.doGet('/reports/top-clients', { params });
    return data;
};

export const getProductsLossesService = async (params) => {
    const { data } = await axiosClientApi.doGet('/reports/products-losses', { params });
    return data;
};

export const getPaymentMethodsService = async (params) => {
    const { data } = await axiosClientApi.doGet('/reports/payment-methods', { params });
    return data;
};

export const getLoginAttemptsService = async (params) => {
    const { data } = await axiosClientApi.doGet('/reports/login-attempts', { params });
    return data;
};
