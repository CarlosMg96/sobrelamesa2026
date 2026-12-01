import { IncomeStatus, IncomeType } from "../../../constants/status_events";

export interface IncomeListFilters {
    pageNumber: number;
    pageLength: number;
    search?: string;
    status?: string;
    formaPago?: string;
    tipoIngreso?: string;
    startDate?: string;
    endDate?: string;
    dateField?: "created_at" | "fecha";
    orderBy?: "DESC" | "ASC";
    eventoId?: number;
}

export interface IncomeItem {
    id: number;
    evento_id: number;
    importe_real: number;
    importe: number;
    fecha: string;
    fecha_devolucion: string | null;
    forma_pago: number;
    forma_pago_label: string;
    comprobante: string;
    comprobante_local: boolean;
    concepto: string;
    num_factura: string;
    tipo_ingreso: IncomeType | string;
    status: IncomeStatus | number;
    status_label: string;
    created_at: string | Date | null;
    updated_at: string | Date | null;
    cliente: string | null;
    num_tel: string | null;
    email: string | null;
    empresa: string | null;
    agente: string | null;
    evento: string | null;
    ultima_accion: string | null;
    fecha_ultima_accion: string | Date | null;
    usuario_ultima_accion: string | null;
}

export interface IncomeHistoryItem {
    id: number;
    ingreso_evento_id: number;
    usuario_id: number;
    usuario_name: string | null;
    accion: string;
    status: number;
    created_at: string | Date | null;
}

export interface IncomeDetailResponse {
    income: IncomeItem;
    history: IncomeHistoryItem[];
    event_status_pago: number | null;
    event_status_deposito: number | null;
    event_deposito: number | null;
}

export interface IncomeSummary {
    total_records: number;
    total_importe_real: number;
    total_importe: number;
    total_aprobado: number;
    count_aprobado: number;
    total_pendiente: number;
    count_pendiente: number;
    total_rechazado: number;
    count_rechazado: number;
    total_abonos: number;
    total_depositos: number;
    total_devoluciones: number;
    total_deudas: number;
}

export interface IncomePagination {
    total: number;
    current_page: number;
    per_page: number;
    total_pages: number;
}

export interface IncomeListResponse {
    items: IncomeItem[];
    pagination: IncomePagination;
    summary: IncomeSummary;
}

export interface CreateIncomeDTO {
    evento_id: number;
    importe: number;
    importe_real?: number | null;
    fecha: string;
    fecha_devolucion?: string | null;
    forma_pago: number;
    concepto: string;
    num_factura?: string;
    tipo_ingreso: IncomeType;
    deposito?: number | null;
    evidenceBase64?: string;
    evidenceFilename?: string;
}

export interface UpdateIncomeDTO {
    importe?: number;
    importe_real?: number | null;
    fecha?: string;
    fecha_devolucion?: string | null;
    forma_pago?: number;
    concepto?: string;
    num_factura?: string;
    tipo_ingreso?: IncomeType;
    evidenceBase64?: string;
    evidenceFilename?: string;
}

export interface IncomeActionResult {
    ok: boolean;
    message: string;
    income?: IncomeItem | null;
}
