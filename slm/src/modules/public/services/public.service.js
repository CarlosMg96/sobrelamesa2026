import axios from 'axios';

const rawUrl = process.env.REACT_APP_SERVER_URL || 'http://localhost:3000/api';
const SERVER_URL = rawUrl.endsWith('/api')
    ? rawUrl
    : `${rawUrl.replace(/\/+$/, '')}/api`;
const SERVER_ORIGIN = SERVER_URL.replace(/\/api$/, '');

// Cliente axios plano SIN interceptores de autenticación para rutas públicas
const publicHttp = axios.create({
    baseURL: SERVER_URL,
    timeout: 30000,
});

export const getPublicQuote = async (token) => {
    const { data } = await publicHttp.get(
        `/public/quote/${encodeURIComponent(token)}`
    );
    return data;
};

export const signPublicQuote = async (token, payload) => {
    const { data } = await publicHttp.post(
        `/public/quote/${encodeURIComponent(token)}/sign`,
        payload
    );
    return data;
};

export const getPublicLogistics = async (token) => {
    const { data } = await publicHttp.get(
        `/public/logistics/${encodeURIComponent(token)}`
    );
    return data;
};

export const signPublicLogistics = async (token, payload) => {
    const { data } = await publicHttp.post(
        `/public/logistics/${encodeURIComponent(token)}/sign`,
        payload
    );
    return data;
};

export const getPublicPolicies = async () => {
    const { data } = await publicHttp.get('/public/policies');
    return data;
};

export const getQuotePdfUrl = (eventId) =>
    `${SERVER_URL}/events/pdf/${encodeURIComponent(eventId)}`;

export const getLogisticsPdfUrl = (eventId) =>
    `${SERVER_URL}/events/pdf/logistica/${encodeURIComponent(eventId)}`;

export const getSignatureImageUrl = (firmaUrl) => {
    if (!firmaUrl) return null;
    if (/^https?:\/\//i.test(firmaUrl)) return firmaUrl;
    return `${SERVER_ORIGIN}${firmaUrl.startsWith('/') ? '' : '/'}${firmaUrl}`;
};

export const getProductImageUrl = (imagen) => {
    const file = imagen && String(imagen).trim() !== ''
        ? String(imagen).trim()
        : 'default_vacio-min.png';
    return `https://sobre-la-mesa.com/images/productos/${file}`;
};

export const formatCurrency = (amount) => {
    const numeric = Number(amount || 0);
    return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(numeric);
};

const DIAS_ES = [
    'Domingo',
    'Lunes',
    'Martes',
    'Miércoles',
    'Jueves',
    'Viernes',
    'Sábado',
];

const MESES_ES = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
];

export const formatLongSpanishDate = (dateStr) => {
    if (!dateStr || dateStr === '0000-00-00') return 'Por confirmar';
    const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    let dateObj;
    if (match) {
        dateObj = new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3])
        );
    } else {
        dateObj = new Date(dateStr);
    }
    if (Number.isNaN(dateObj.getTime())) return String(dateStr);

    const diaSemana = DIAS_ES[dateObj.getDay()];
    const dia = String(dateObj.getDate()).padStart(2, '0');
    const mes = MESES_ES[dateObj.getMonth()];
    const anio = dateObj.getFullYear();
    return `${diaSemana}, ${dia} de ${mes} de ${anio}`;
};

export const formatTime12h = (timeStr) => {
    if (!timeStr) return '';
    const clean = String(timeStr).trim();
    const match = clean.match(/^(\d{1,2}):(\d{2})/);
    if (!match) return clean;
    let hours = Number(match[1]);
    const minutes = match[2];
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
};

export const formatScheduleText = (fecha, horaInicio, horaFin, tipoHorario) => {
    const fechaTxt = formatLongSpanishDate(fecha);
    if (fechaTxt === 'Por confirmar') return fechaTxt;

    if (String(tipoHorario || '').toUpperCase() === 'ABIERTO') {
        return `${fechaTxt} — Horario abierto`;
    }

    const start = formatTime12h(horaInicio);
    const end = formatTime12h(horaFin);
    if (start && end) {
        return `${fechaTxt} · ${start} a ${end}`;
    }
    if (start) {
        return `${fechaTxt} · ${start}`;
    }
    return fechaTxt;
};
