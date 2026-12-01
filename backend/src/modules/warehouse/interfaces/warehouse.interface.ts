export type WarehouseColumn =
    | "confirmado"
    | "preparacion"
    | "listos"
    | "transito"
    | "con_nota"
    | "recibido";

export type WarehouseRangePreset = "default" | "week" | "month" | "collected" | "all";

export interface WarehouseListFilters {
    search?: string;
    range?: WarehouseRangePreset;
    startDate?: string;
    endDate?: string;
    column?: WarehouseColumn | "";
    statusEntrega?: number | null;
    statusRecibido?: number | null;
    agenteId?: number | null;
}

export interface WarehouseEventRow {
    id: number;
    fecha_cotizacion: string;
    cliente_id: number;
    agente_id: number;
    estatus: number;
    tipo_venta: number | null;
    tipo_evento: number;
    no_personas: number | null;
    deposito: number;
    status_deposito: number | null;
    fecha_evento: string;
    hora_evento: string;
    fecha_entrega: string | null;
    hora_entrega: string | null;
    tipo_horario_entrega: string | null;
    hora_entrega_fin: string | null;
    fecha_recoleccion: string | null;
    hora_recoleccion: string | null;
    tipo_horario_recoleccion: string | null;
    hora_recoleccion_fin: string | null;
    domicilio_entrega: string;
    domicilio_recoleccion: string | null;
    status_entrega: number;
    status_recibido: number;
    status_pago: number | null;
    firma: string | null;
    firma_logistica: string | null;
    firma_remision: string | null;
    status_firmas: string | null;
    cliente: string | null;
    num_tel: string | null;
    email: string | null;
    empresa: string | null;
    agente: string | null;
    evento: string | null;
    comentario: string | null;
    total_items: number | null;
    total_cantidad: number | null;
    total_recibida: number | null;
}

export interface WarehouseEventItem {
    id: number;
    folio: string;
    clienteId: number;
    cliente: string;
    empresa: string;
    numTel: string;
    email: string;
    agenteId: number;
    agente: string;
    tipoEvento: number;
    evento: string;
    noPersonas: number | null;
    fechaEvento: string;
    horaEvento: string;
    fechaEntrega: string;
    horaEntrega: string;
    horaEntregaFin: string | null;
    tipoHorarioEntrega: string;
    fechaRecoleccion: string;
    horaRecoleccion: string;
    horaRecoleccionFin: string | null;
    tipoHorarioRecoleccion: string;
    domicilioEntrega: string;
    domicilioRecoleccion: string;
    estatus: number;
    statusEntrega: number;
    statusRecibido: number;
    statusDeposito: number;
    statusPago: number;
    firmaRemision: string | null;
    firmaLogistica: string | null;
    statusFirmas: string | null;
    ultimoComentario: string;
    column: WarehouseColumn;
    columnLabel: string;
    totalItems: number;
    totalCantidad: number;
    totalRecibida: number;
}

export interface WarehouseDetailProductRow {
    detalle_id: number;
    evento_id: number;
    producto_id: number;
    cantidad: number;
    cantidad_recibida: number;
    descuento: number | null;
    dias: number | null;
    row_position: number;
    nota_descuento: number | null;
    agregado_por: string | null;
    agregado_en: string | null;
    precio_producto: number;
    precio_reposicion: number;
    clave: string | null;
    producto: string | null;
    imagen: string | null;
    stock: number | null;
}

export interface WarehouseDetailProduct {
    detalleId: number;
    eventoId: number;
    productoId: number;
    clave: string;
    producto: string;
    imagen: string;
    stock: number;
    cantidad: number;
    cantidadRecibida: number;
    faltante: number;
    rowPosition: number;
    descuento: number;
    notaDescuento: number;
    dias: number;
    precioProducto: number;
    precioReposicion: number;
    agregadoEn: string;
    agregadoPor: string;
}

export interface WarehouseEventDetailResponse {
    event: WarehouseEventItem;
    items: WarehouseDetailProduct[];
    summary: {
        totalItems: number;
        totalCantidad: number;
        totalRecibida: number;
        totalFaltante: number;
    };
}

export interface ConfirmReceivedItemInput {
    detalleId?: number;
    productoId: number;
    rowPosition?: number;
    cantidadRecibida: number;
    notaDescuento?: number;
}

export interface ConfirmReceivedResult {
    eventId: number;
    statusRecibido: number;
    estatus: number;
    missingItemsCount: number;
    totalMissingUnits: number;
}

export interface InternalCommentRow {
    id: number;
    comentario: string;
    evento_id: number;
    user_id: number;
    user_name: string;
    created_at: string;
    updated_at: string;
}

export interface InternalCommentItem {
    id: number;
    eventoId: number;
    userId: number;
    userName: string;
    comentario: string;
    createdAt: string;
    updatedAt: string;
}
