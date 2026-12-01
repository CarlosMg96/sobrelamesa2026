export interface CompanySearchItem {
    id: number;
    empresa: string;
    rfc_empresa: string | null;
    num_tel_empresa: string | null;
}

export interface ClientSearchItem {
    id: number;
    full_name: string;
    email: string | null;
    num_tel: string | null;
    empresa_id: number | null;
    empresa: string | null;
}

export interface ClientSearchResult {
    empresas: CompanySearchItem[];
    clientes: ClientSearchItem[];
}

export interface ClientEntityInfo {
    id: number;
    tipo: "cliente" | "empresa";
    nombre: string;
    empresa: string | null;
    email: string | null;
    num_tel: string | null;
    rfc: string | null;
}

export interface ClientEventItem {
    id: number;
    no_cotizacion: string;
    fecha_evento: string;
    fecha_cotizacion: string;
    estatus: number;
    estatus_label: string;
    status_recibido: number;
    descuento: number;
    full_name: string;
    email: string | null;
    num_tel: string | null;
    empresa: string | null;
    agente: string | null;
    tipo_evento: string | null;
    subtotal_sin_iva: number;
    iva: number;
    total_con_iva: number;
    descuento_monto: number;
    total_cotizacion: number;
    perdidas: number;
}

export interface ClientEventsSummary {
    total_eventos: number;
    subtotal_sin_iva: number;
    iva: number;
    total_con_iva: number;
    descuento_monto: number;
    total_cotizacion: number;
    perdidas: number;
    eventos_con_perdidas: number;
    by_status: Record<string, number>;
}

export interface ClientEventsFilter {
    status?: number;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
    sortBy?: "id" | "fecha_evento" | "total_cotizacion" | "perdidas";
    sortDir?: "asc" | "desc";
}

export interface ClientEventsResult {
    entity: ClientEntityInfo | null;
    summary: ClientEventsSummary;
    eventos: ClientEventItem[];
}
