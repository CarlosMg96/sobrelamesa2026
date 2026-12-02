export interface PublicPolicyItem {
    id: number;
    politicas: string;
    type_politicas: 'Titulo' | 'Subtitulo' | 'Descripcion' | string;
    row_order: number;
    status: number;
    updated_at: string | null;
}

export interface PublicEventInfo {
    id: number;
    folio: string;
    estatus: number;
    estatus_label: string;
    fecha_cotizacion: string | null;
    fecha_evento: string | null;
    hora_evento: string | null;
    fecha_entrega: string | null;
    hora_entrega: string | null;
    hora_entrega_fin: string | null;
    tipo_horario_entrega: string | null;
    fecha_recoleccion: string | null;
    hora_recoleccion: string | null;
    hora_recoleccion_fin: string | null;
    tipo_horario_recoleccion: string | null;
    domicilio_entrega: string | null;
    domicilio_recoleccion: string | null;
    no_personas: number | null;
    tipo_evento_nombre: string | null;
    cliente_nombre: string | null;
    empresa_nombre: string | null;
    cliente_telefono: string | null;
    cliente_email: string | null;
    agente_id: number | null;
    solver_nombre: string | null;
    solver_email: string | null;
    firma: string | null;
    firma_url: string | null;
    is_quote_signed: boolean;
    firma_logistica: string | null;
    firma_logistica_url: string | null;
    is_logistics_signed: boolean;
    status_firmas: string | null;
    accept_politicas: boolean;
    correct_datos: boolean;
    deposito_enabled: boolean;
    descuento_evento: number;
    lavado_desinfeccion: number;
    descuento_lavado: number;
    url_seguimiento: string | null;
}

export interface PublicQuoteItem {
    tipo: 1 | 2 | 3; // 1 = producto, 2 = nota, 3 = seccion
    row_position: number;
    // Para tipo 2 y 3
    content_seccion?: string;
    // Para tipo 1
    id?: number;
    producto_id?: number;
    producto?: string;
    imagen?: string | null;
    medidas?: string | null;
    categoria?: string | null;
    cantidad?: number;
    dias?: number;
    descuento?: number;
    precio_renta?: number;
    precio_unitario_final?: number;
    precio_reposicion?: number;
    subtotal?: number;
    agregado_en?: string;
}

export interface PublicLogisticsItem {
    tipo: 1 | 2 | 3;
    row_position: number;
    content_seccion?: string;
    id?: number;
    producto_id?: number;
    producto?: string;
    imagen?: string | null;
    medidas?: string | null;
    categoria?: string | null;
    cantidad?: number;
    dias?: number;
    agregado_en?: string;
}

export interface PublicQuoteTotals {
    subtotal: number;
    subtotal_sin_descuento: number;
    precio_sin_iva: number;
    iva: number;
    costo_servicios: number;
    descuento_porcentaje: number;
    descuento_aplicado: number;
    lavado_desinfeccion: number;
    descuento_lavado: number;
    lavado_total: number;
    deposito_enabled: boolean;
    deposito: number;
    total: number;
    has_item_discounts: boolean;
}

export interface PublicQuoteResponse {
    event: PublicEventInfo;
    items: PublicQuoteItem[];
    totals: PublicQuoteTotals;
    policies: PublicPolicyItem[];
}

export interface PublicLogisticsResponse {
    event: PublicEventInfo;
    items: PublicLogisticsItem[];
    total_piezas: number;
    policies: PublicPolicyItem[];
}

export interface SignQuotePayload {
    signatureBase64: string;
    correct_datos?: boolean;
    accept_politicas?: boolean;
}

export interface SignLogisticsPayload {
    signatureBase64?: string;
    correct_datos?: boolean;
    accept_politicas?: boolean;
    acceptOnly?: boolean;
}

export interface SignResult {
    evento_id: number;
    firma: string | null;
    firma_url: string | null;
    status_firmas: string;
    accept_politicas: boolean;
    correct_datos: boolean;
}
