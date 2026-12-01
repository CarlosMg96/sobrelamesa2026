export type HolidayOrigin = "OFICIAL" | "PERSONALIZADO";
export type HolidayActionType = "ALERTA" | "BLOQUEO" | "CARGO_EXTRA" | "HORARIO_ESPECIAL";

export interface HolidayRow {
    id: number;
    fecha: string;
    nombre: string;
    tipo: string;
    bloqueado: number;
    tipo_accion: string;
    costo_extra: number | string;
    porcentaje_extra: number | string;
    forzar_tipo_horario: string | null;
    notas: string | null;
    created_by: number | null;
    created_at: string | Date | null;
    updated_at: string | Date | null;
}

export interface HolidayDTO {
    id: number;
    fecha: string;
    nombre: string;
    tipo: HolidayOrigin | string;
    bloqueado: boolean;
    tipo_accion: HolidayActionType | string;
    costo_extra: number;
    porcentaje_extra: number;
    forzar_tipo_horario: string | null;
    notas: string | null;
    created_by: number | null;
    created_at: string | null;
    updated_at: string | null;
}

export interface CreateHolidayInput {
    fecha: string;
    nombre: string;
    tipo?: string;
    bloqueado?: boolean | number;
    tipo_accion?: string;
    costo_extra?: number;
    porcentaje_extra?: number;
    forzar_tipo_horario?: string | null;
    notas?: string | null;
    created_by?: number | null;
}

export interface UpdateHolidayInput {
    fecha?: string;
    nombre?: string;
    tipo?: string;
    bloqueado?: boolean | number;
    tipo_accion?: string;
    costo_extra?: number;
    porcentaje_extra?: number;
    forzar_tipo_horario?: string | null;
    notas?: string | null;
}

export interface SeedHolidaysResult {
    year: number;
    inserted: number;
    totalForYear: number;
}

export type PolicyType = "Titulo" | "Descripcion" | "Subtitulo";

export interface PolicyRow {
    id: number;
    politicas: string | null;
    type_politicas: PolicyType;
    row_order: number;
    created_for: number | null;
    created_by_name?: string | null;
    status: number;
    created_at: string | Date | null;
    updated_at: string | Date | null;
}

export interface PolicyDTO {
    id: number;
    politicas: string;
    type_politicas: PolicyType;
    row_order: number;
    created_for: number | null;
    created_by_name: string | null;
    status: number;
    created_at: string | null;
    updated_at: string | null;
}

export interface CreatePolicyInput {
    politicas: string;
    type_politicas?: PolicyType;
    row_order?: number;
    created_for?: number | null;
}

export interface UpdatePolicyInput {
    politicas?: string;
    type_politicas?: PolicyType;
    row_order?: number;
    status?: number;
    created_for?: number | null;
}

export interface ReorderPolicyItem {
    id: number;
    row_order: number;
}

export interface EventTypeRow {
    id: number;
    evento: string;
    status: number;
    created_at: string | Date | null;
    updated_at: string | Date | null;
}

export interface EventTypeDTO {
    id: number;
    evento: string;
    status: number;
    created_at: string | null;
    updated_at: string | null;
}

export interface CreateEventTypeInput {
    evento: string;
}

export interface UpdateEventTypeInput {
    evento?: string;
    status?: number;
}

export interface SettingsSummaryDTO {
    holidays: {
        totalCurrentYear: number;
        blockedCurrentYear: number;
        totalAll: number;
        blockedAll: number;
    };
    policies: {
        active: number;
        total: number;
    };
    eventTypes: {
        active: number;
        total: number;
    };
}
