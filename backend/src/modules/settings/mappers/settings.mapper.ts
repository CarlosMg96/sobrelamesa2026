import {
    EventTypeDTO,
    EventTypeRow,
    HolidayDTO,
    HolidayRow,
    PolicyDTO,
    PolicyRow,
    PolicyType,
} from "../interfaces/settings.interface";

const toIsoStringOrNull = (value: string | Date | null | undefined): string | null => {
    if (!value) return null;
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value.toISOString();
    }
    return String(value);
};

export const mapHolidayRowToDTO = (row: HolidayRow): HolidayDTO => {
    const fechaRaw = String(row.fecha || "");
    const fecha = fechaRaw.includes("T") ? fechaRaw.split("T")[0] : fechaRaw.slice(0, 10);

    return {
        id: Number(row.id),
        fecha,
        nombre: String(row.nombre || ""),
        tipo: String(row.tipo || "OFICIAL"),
        bloqueado: Boolean(Number(row.bloqueado)),
        tipo_accion: String(row.tipo_accion || "ALERTA"),
        costo_extra: Number(row.costo_extra) || 0,
        porcentaje_extra: Number(row.porcentaje_extra) || 0,
        forzar_tipo_horario: row.forzar_tipo_horario ? String(row.forzar_tipo_horario) : null,
        notas: row.notas !== null && row.notas !== undefined ? String(row.notas) : null,
        created_by: row.created_by !== null && row.created_by !== undefined ? Number(row.created_by) : null,
        created_at: toIsoStringOrNull(row.created_at),
        updated_at: toIsoStringOrNull(row.updated_at),
    };
};

const normalizePolicyType = (value: unknown): PolicyType => {
    const str = String(value || "Descripcion");
    if (str === "Titulo" || str === "Subtitulo" || str === "Descripcion") {
        return str;
    }
    return "Descripcion";
};

export const mapPolicyRowToDTO = (row: PolicyRow): PolicyDTO => ({
    id: Number(row.id),
    politicas: row.politicas !== null && row.politicas !== undefined ? String(row.politicas) : "",
    type_politicas: normalizePolicyType(row.type_politicas),
    row_order: Number(row.row_order) || 0,
    created_for: row.created_for !== null && row.created_for !== undefined ? Number(row.created_for) : null,
    created_by_name: row.created_by_name ? String(row.created_by_name) : null,
    status: Number(row.status) === 1 ? 1 : 0,
    created_at: toIsoStringOrNull(row.created_at),
    updated_at: toIsoStringOrNull(row.updated_at),
});

export const mapEventTypeRowToDTO = (row: EventTypeRow): EventTypeDTO => ({
    id: Number(row.id),
    evento: String(row.evento || ""),
    status: Number(row.status) === 1 ? 1 : 0,
    created_at: toIsoStringOrNull(row.created_at),
    updated_at: toIsoStringOrNull(row.updated_at),
});
