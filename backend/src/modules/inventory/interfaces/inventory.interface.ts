export interface InventoryRangeItem {
    producto_ids: number;
    producto: string;
    clave: string;
    imagen: string;
    totalP: number;
    cantidad_recibida_total: number;
    cantidad_productos: number | null;
    cantidad_movimiento: number;
    stock_inicial: number;
    stock_disponible: number;
}

export interface InventoryAllItem {
    id: number;
    clave: string;
    producto: string;
    imagen: string;
    stock: number;
    extras: {
        ocupado: number;
        total: number;
    };
}

export interface ProductEventUsage {
    id_evento: number;
    cliente_id: number;
    full_name: string;
    empresa: string;
    estatus: number;
    status_recibido: number;
    cantidad: number;
    cantidad_recibida: number;
    producto_id: number;
    fecha_entrega: string;
    fecha_recoleccion: string;
    perdida: number;
}

export interface ProductEventsResult {
    events: ProductEventUsage[];
    total_perdidas: number;
    startDate?: string;
    endDate?: string;
}

export interface LossNoteProductItem {
    id: number;
    evento_id: number;
    producto_id: number;
    cantidad: number;
    cantidad_recibida: number;
    descuento: number | null;
    dias: number | null;
    agregado_en: string;
    precio_producto: number;
    precio_reposicion: number;
    producto: string;
    imagen: string;
    clave: string;
    precio_renta: number;
    perdida: number;
}

export interface InventoryCategory {
    id: number;
    categoria: string;
}

export interface InventoryDayProductRow {
    id: number;
    clave: string;
    nombre: string;
    categoria: string | null;
    stock: number;
    days: Record<string, number>;
}

export interface InventoryDayMatrixResult {
    start_date: string;
    end_date: string;
    days: string[];
    day_counts: Record<string, number>;
    products: InventoryDayProductRow[];
    maintenance: boolean;
}

export interface InventoryDayEventSummary {
    id: number;
    cliente: string;
}

export interface InventoryDayDetailResult {
    date: string;
    events: InventoryDayEventSummary[];
    rows: Record<number, Record<number, number>>;
}

export interface InventoryDayEventHeader {
    id: number;
    estatus: number;
    fecha_entrega: string;
    fecha_recoleccion: string;
    cliente: string;
    tipo_evento: string | null;
    agente: string | null;
}

export interface InventoryDayEventItem {
    producto_id: number;
    clave: string;
    nombre: string;
    categoria: string | null;
    cantidad: number;
    precio_producto: number;
}

export interface InventoryDayEventDetailResult {
    evento: InventoryDayEventHeader;
    items: InventoryDayEventItem[];
}

export interface MaintenanceCategoryValue {
    dias: number;
    total: number;
}

export interface MaintenanceCategoryInfo {
    categoria: string;
    valores: MaintenanceCategoryValue[];
    total: number;
}
