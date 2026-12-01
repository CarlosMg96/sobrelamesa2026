import {
    AuditActor,
    ChangeStockDTO,
    CreateProductDTO,
    Product,
    ProductCategory,
    ProductHistoryResponse,
    ProductListFilters,
    ProductListResponse,
    ProductProviderLink,
    ProductStatistics,
    ProductSubcategory,
    ProviderCompany,
    ProviderCompanyDTO,
    SolverOption,
    UpdateProductDTO,
} from "../interfaces/products";

export interface ProductRepository {
    // Products
    getListProducts(filters: ProductListFilters): Promise<ProductListResponse | null>;
    getAllActiveProducts(): Promise<Product[]>;
    getInventoryStatistics(): Promise<ProductStatistics>;
    getProductById(id: number): Promise<Product | null>;
    createProduct(data: CreateProductDTO, actor: AuditActor): Promise<Product | null>;
    updateProduct(data: UpdateProductDTO, actor: AuditActor): Promise<Product | null>;
    updateProductImage(id: number, filename: string): Promise<boolean>;
    deleteProduct(id: number, actor: AuditActor): Promise<Product | null>;
    duplicateProduct(id: number, actor: AuditActor): Promise<Product | null>;

    // Stock & History
    checkStockAvailability(productIds: number[], startDate: string, endDate: string, eventId?: number): Promise<Record<number, { stock: number; used: number; available: number }>>;
    changeStock(dto: ChangeStockDTO, actor: AuditActor): Promise<{ updated: boolean; message: string; product?: Product }>;
    getProductHistory(productId: number): Promise<ProductHistoryResponse | null>;

    // Product <-> Providers
    getProductProviders(productId: number): Promise<ProductProviderLink[]>;
    upsertProductProvider(productId: number, proveedorId: number, precioCompra: number): Promise<ProductProviderLink | null>;
    deleteProductProvider(provProdId: number): Promise<boolean>;
    getProviderProductPrice(productId: number, providerId: number): Promise<{ precio_compra: number | null; descuento_empresa: number }>;

    // Categories CRUD
    getCategories(): Promise<ProductCategory[]>;
    createCategory(categoria: string, diasMantenimiento?: number): Promise<ProductCategory | null>;
    updateCategory(id: number, categoria: string, diasMantenimiento?: number): Promise<ProductCategory | null>;
    deleteCategory(id: number): Promise<boolean>;

    // Subcategories CRUD
    getSubcategories(): Promise<ProductSubcategory[]>;
    createSubcategory(subCategoria: string): Promise<ProductSubcategory | null>;
    updateSubcategory(id: number, subCategoria: string): Promise<ProductSubcategory | null>;
    deleteSubcategory(id: number): Promise<boolean>;

    // Providers (Empresas) CRUD
    getProviders(tipoCap?: number, search?: string): Promise<ProviderCompany[]>;
    createProvider(dto: ProviderCompanyDTO): Promise<ProviderCompany | null>;
    updateProvider(id: number, dto: ProviderCompanyDTO): Promise<ProviderCompany | null>;
    deleteProvider(id: number): Promise<boolean>;
    getSolvers(): Promise<SolverOption[]>;
}
