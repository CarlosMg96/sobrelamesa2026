export interface ProductProviderLink {
    prov_pro_id?: number;
    proveedor_id: number;
    producto_id?: number;
    precio_compra: number;
    empresa?: string;
    num_tel_empresa?: string | null;
    descuento_empresa?: number;
}

export interface Product {
    id: number;
    clave?: string | null;
    producto?: string | null;
    stock: number;
    medidas?: string | null;
    categoria_producto_id: number;
    subcategoria_id: number;
    precio_renta: number;
    reparacion: number;
    imagen?: string | null;
    precio_reposicion: number;
    dias_mantenimiento: number;
    costo: number;
    deposito_garantia: number;
    costo_sin_iva: number;
    status?: number;
    categoria?: string;
    sub_categoria?: string;
    cant_apartado?: number;
    cant_fuera_bodega?: number;
    disponible?: number;
    proveedor?: string;
    proveedores?: ProductProviderLink[];
    created_at: string;
    updated_at: string;
}

export interface ProductListFilters {
    pageNumber: number;
    pageLength: number;
    search?: string;
    categoryId?: number;
    subcategoryId?: number;
    providerId?: number;
    sortColumn?: string;
    sortOrder?: 'ASC' | 'DESC';
}

export interface ProductPagination {
    total: number;
    current_page: number;
    per_page: number;
    total_pages: number;
}

export interface ProductListResponse {
    data: Product[];
    pagination: ProductPagination;
}

export interface ProductStatistics {
    totalProducts: number;
    totalValueRent: number;
    totalValueReposicion: number;
    totalUnits: number;
}

export interface CreateProductDTO {
    clave?: string | null;
    producto: string;
    stock: number;
    medidas?: string | null;
    categoria_producto_id: number;
    subcategoria_id: number;
    precio_renta: number;
    reparacion: number;
    imagen?: string | null;
    precio_reposicion: number;
    dias_mantenimiento: number;
    costo: number;
    deposito_garantia: number;
    costo_sin_iva: number;
    list_proveedores?: Array<{ proveedor_id: number; precio_compra: number }>;
}

export interface UpdateProductDTO extends Partial<CreateProductDTO> {
    id: number;
}

export interface ChangeStockDTO {
    producto_id: number;
    cantidad_productos: number;
    tipo_nota: number;
    comentario_historial?: string | null;
}

export interface ProductHistoryEntry {
    id: number;
    producto_id: number;
    cantidad_productos: number;
    created_for: number | null;
    created_for_name?: string | null;
    tipo_nota: number;
    evento_id: number;
    comentario_historial: string | null;
    stock_acumulado: number;
    created_at: string;
    updated_at: string;
}

export interface ProductLogEntry {
    id: number;
    producto_id: number;
    accion: string;
    nueva_dato: string | null;
    viejo_dato: string | null;
    creado_por: string | null;
    fecha_registro: string;
}

export interface ProductHistoryResponse {
    historial: ProductHistoryEntry[];
    logs: ProductLogEntry[];
    stock_disponible: number;
}

export interface ProductCategory {
    id: number;
    categoria: string;
    dias_mantenimiento?: number;
    status?: number;
    created_at?: string;
    updated_at?: string;
}

export interface ProductSubcategory {
    id: number;
    sub_categoria: string;
    status?: number;
    created_at?: string;
    updated_at?: string;
}

export interface ProviderCompany {
    id: number;
    empresa: string;
    clave_empresa?: string | null;
    rfc_empresa?: string | null;
    agente_empresa_id: number;
    agente_nombre?: string | null;
    direccion_empresa?: string | null;
    num_tel_empresa?: string | null;
    descuento_empresa: number;
    forma_pago_autorizada_empresa: number;
    constancia_fiscal_empresa?: string | null;
    tipo_empresa: number;
    tipo_c_a_p: number;
    notas_empresa?: string | null;
    status_empresa?: number;
    created_at?: string;
    updated_at?: string;
}

export interface ProviderCompanyDTO {
    empresa: string;
    clave_empresa?: string | null;
    rfc_empresa?: string | null;
    agente_empresa_id?: number;
    direccion_empresa?: string | null;
    num_tel_empresa?: string | null;
    descuento_empresa?: number;
    forma_pago_autorizada_empresa?: number;
    tipo_empresa?: number;
    tipo_c_a_p?: number;
    notas_empresa?: string | null;
}

export interface SolverOption {
    id: number;
    name: string;
}

export interface AuditActor {
    id: number;
    name: string;
}
