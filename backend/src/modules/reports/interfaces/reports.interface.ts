export interface ReportDateRange {
    startDate: string;
    endDate: string;
}

export interface ReportSummaryResult {
    range: ReportDateRange;
    kpis: {
        total_cotizaciones: number;
        eventos_confirmados: number;
        eventos_finalizados: number;
        eventos_confirmados_finalizados: number;
        eventos_cotizados: number;
        eventos_cancelados: number;
        tasa_conversion: number;
        monto_estimado_eventos: number;
        ingresos_autorizados: number;
        ingresos_pendientes: number;
        count_ingresos_autorizados: number;
        total_perdidas_piezas: number;
        total_perdidas_monto: number;
        eventos_con_perdida: number;
        nuevos_clientes: number;
        nuevas_empresas: number;
    };
}

export type SolverDateBy = "event" | "quote";
export type SolverStatusFilter =
    | "all"
    | "cancelados"
    | "cotizados"
    | "confirmados"
    | "finalizados"
    | "pagados";

export interface SalesBySolverFilters extends ReportDateRange {
    dateBy?: SolverDateBy;
    agenteId?: number;
    status?: SolverStatusFilter;
}

export interface SalesBySolverRow {
    agente_id: number;
    agente_nombre: string;
    total_eventos: number;
    cotizados: number;
    confirmados: number;
    finalizados: number;
    cancelados: number;
    pagados: number;
    tasa_conversion: number;
    monto_confirmado: number;
    monto_cotizado: number;
    total_piezas: number;
}

export interface SolverEventDetailRow {
    evento_id: number;
    cliente_nombre: string;
    empresa: string;
    estatus: number;
    status_pago: number;
    fecha_evento: string;
    fecha_entrega: string;
    fecha_recoleccion: string;
    fecha_cotizacion: string;
    tipo_venta: number;
    monto_total: number;
}

export interface SalesBySolverResult {
    range: ReportDateRange;
    dateBy: SolverDateBy;
    solvers: SalesBySolverRow[];
    events?: SolverEventDetailRow[];
    totals: {
        total_eventos: number;
        cotizados: number;
        confirmados: number;
        finalizados: number;
        cancelados: number;
        pagados: number;
        monto_confirmado: number;
        monto_cotizado: number;
        total_piezas: number;
        tasa_conversion: number;
    };
}

export type TopProductsMode = "rentados" | "liquidados" | "cotizados" | "todos";

export interface TopProductsFilters extends ReportDateRange {
    mode?: TopProductsMode;
    limit?: number;
    categoriaId?: number;
    search?: string;
}

export interface TopProductRow {
    producto_id: number;
    clave: string;
    producto: string;
    categoria_id: number;
    categoria: string;
    total_piezas: number;
    total_eventos: number;
    monto_total: number;
    precio_promedio: number;
    stock_actual: number;
}

export interface ProductCategoryOption {
    id: number;
    categoria: string;
}

export interface TopProductsResult {
    range: ReportDateRange;
    mode: TopProductsMode;
    items: TopProductRow[];
    categories: ProductCategoryOption[];
    totals: {
        total_productos: number;
        total_piezas: number;
        monto_total: number;
    };
}

export type TopClientsSortBy = "monto" | "eventos";

export interface TopClientsFilters extends ReportDateRange {
    agenteId?: number;
    sortBy?: TopClientsSortBy;
    limit?: number;
}

export interface TopClientRow {
    cliente_id: number;
    nombre: string;
    empresa: string;
    email: string;
    telefono: string;
    agente_nombre: string;
    conteo_eventos: number;
    total_recaudado: number;
    ticket_promedio: number;
    ultimo_evento: string;
}

export interface TopClientsResult {
    range: ReportDateRange;
    sortBy: TopClientsSortBy;
    items: TopClientRow[];
    totals: {
        total_clientes: number;
        total_eventos: number;
        total_recaudado: number;
    };
}

export interface ProductsLossesFilters extends ReportDateRange {
    limit?: number;
}

export interface ProductLossRow {
    producto_id: number;
    clave: string;
    producto: string;
    categoria: string;
    piezas_rentadas: number;
    piezas_recibidas: number;
    total_perdido: number;
    eventos_afectados: number;
    monto_perdido: number;
}

export interface LossNoteEventRow {
    evento_id: number;
    estatus: number;
    status_recibido: number;
    fecha_evento: string;
    fecha_entrega: string;
    fecha_recoleccion: string;
    tipo_venta: number;
    cliente: string;
    empresa: string;
    agente: string;
    tipo_evento: string;
    piezas_perdidas: number;
    monto_perdido: number;
}

export interface ProductsLossesResult {
    range: ReportDateRange;
    products: ProductLossRow[];
    events: LossNoteEventRow[];
    totals: {
        total_piezas_perdidas: number;
        total_monto_perdido: number;
        total_productos_afectados: number;
        total_eventos_con_perdida: number;
    };
}

export interface PaymentMethodIncomeRow {
    forma_pago: number;
    metodo_nombre: string;
    total_registros: number;
    monto_autorizado: number;
    monto_pendiente: number;
    monto_rechazado: number;
    monto_total: number;
    porcentaje: number;
}

export interface PaymentIncomeTypeRow {
    tipo_ingreso: string;
    total_registros: number;
    monto_autorizado: number;
    monto_pendiente: number;
    monto_total: number;
}

export interface PaymentEventTypeRow {
    tipo_pago: number;
    metodo_nombre: string;
    total_eventos: number;
    monto_estimado: number;
    porcentaje: number;
}

export interface PaymentMethodsResult {
    range: ReportDateRange;
    byIncomeMethod: PaymentMethodIncomeRow[];
    byIncomeType: PaymentIncomeTypeRow[];
    byEventPaymentType: PaymentEventTypeRow[];
    totals: {
        total_ingresos_autorizados: number;
        total_ingresos_pendientes: number;
        total_ingresos_rechazados: number;
        total_registros_ingresos: number;
        total_eventos: number;
        total_monto_eventos: number;
    };
}

export type LoginAttemptStatusFilter = "all" | "success" | "failed";

export interface LoginAttemptsFilters extends ReportDateRange {
    status?: LoginAttemptStatusFilter;
    search?: string;
    limit?: number;
}

export interface LoginAttemptRow {
    id: number;
    user_id: number | null;
    usuario_nombre: string | null;
    email: string;
    ip_address: string;
    user_agent: string;
    status: "success" | "failed";
    created_at: string;
}

export interface LoginAttemptsResult {
    range: ReportDateRange;
    tableAvailable: boolean;
    items: LoginAttemptRow[];
    summary: {
        total: number;
        success: number;
        failed: number;
        unique_ips: number;
        unique_emails: number;
    };
}
