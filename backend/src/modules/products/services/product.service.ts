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
import { ProductRepository } from "../repository/product.repository";

export class ProductService {
    constructor(private readonly repo: ProductRepository) {}

    // Products
    async getListProducts(filters: ProductListFilters): Promise<ProductListResponse | null> {
        return await this.repo.getListProducts(filters);
    }

    async getAllActiveProducts(): Promise<Product[]> {
        return await this.repo.getAllActiveProducts();
    }

    async getInventoryStatistics(): Promise<ProductStatistics> {
        return await this.repo.getInventoryStatistics();
    }

    async getProductById(id: number): Promise<Product | null> {
        return await this.repo.getProductById(id);
    }

    async createProduct(data: CreateProductDTO, actor: AuditActor): Promise<Product | null> {
        return await this.repo.createProduct(data, actor);
    }

    async updateProduct(data: UpdateProductDTO, actor: AuditActor): Promise<Product | null> {
        return await this.repo.updateProduct(data, actor);
    }

    async updateProductImage(id: number, filename: string): Promise<boolean> {
        return await this.repo.updateProductImage(id, filename);
    }

    async deleteProduct(id: number, actor: AuditActor): Promise<Product | null> {
        return await this.repo.deleteProduct(id, actor);
    }

    async duplicateProduct(id: number, actor: AuditActor): Promise<Product | null> {
        return await this.repo.duplicateProduct(id, actor);
    }

    // Stock & History
    async checkStockAvailability(
        productIds: number[],
        startDate: string,
        endDate: string,
        eventId?: number
    ): Promise<Record<number, { stock: number; used: number; available: number }>> {
        return await this.repo.checkStockAvailability(productIds, startDate, endDate, eventId);
    }

    async changeStock(
        dto: ChangeStockDTO,
        actor: AuditActor
    ): Promise<{ updated: boolean; message: string; product?: Product }> {
        return await this.repo.changeStock(dto, actor);
    }

    async getProductHistory(productId: number): Promise<ProductHistoryResponse | null> {
        return await this.repo.getProductHistory(productId);
    }

    // Product <-> Providers
    async getProductProviders(productId: number): Promise<ProductProviderLink[]> {
        return await this.repo.getProductProviders(productId);
    }

    async upsertProductProvider(
        productId: number,
        proveedorId: number,
        precioCompra: number
    ): Promise<ProductProviderLink | null> {
        return await this.repo.upsertProductProvider(productId, proveedorId, precioCompra);
    }

    async deleteProductProvider(provProdId: number): Promise<boolean> {
        return await this.repo.deleteProductProvider(provProdId);
    }

    async getProviderProductPrice(
        productId: number,
        providerId: number
    ): Promise<{ precio_compra: number | null; descuento_empresa: number }> {
        return await this.repo.getProviderProductPrice(productId, providerId);
    }

    // Categories CRUD
    async getCategories(): Promise<ProductCategory[]> {
        return await this.repo.getCategories();
    }

    async createCategory(categoria: string, diasMantenimiento?: number): Promise<ProductCategory | null> {
        return await this.repo.createCategory(categoria, diasMantenimiento);
    }

    async updateCategory(id: number, categoria: string, diasMantenimiento?: number): Promise<ProductCategory | null> {
        return await this.repo.updateCategory(id, categoria, diasMantenimiento);
    }

    async deleteCategory(id: number): Promise<boolean> {
        return await this.repo.deleteCategory(id);
    }

    // Subcategories CRUD
    async getSubcategories(): Promise<ProductSubcategory[]> {
        return await this.repo.getSubcategories();
    }

    async createSubcategory(subCategoria: string): Promise<ProductSubcategory | null> {
        return await this.repo.createSubcategory(subCategoria);
    }

    async updateSubcategory(id: number, subCategoria: string): Promise<ProductSubcategory | null> {
        return await this.repo.updateSubcategory(id, subCategoria);
    }

    async deleteSubcategory(id: number): Promise<boolean> {
        return await this.repo.deleteSubcategory(id);
    }

    // Providers (Empresas) CRUD
    async getProviders(tipoCap?: number, search?: string): Promise<ProviderCompany[]> {
        return await this.repo.getProviders(tipoCap, search);
    }

    async createProvider(dto: ProviderCompanyDTO): Promise<ProviderCompany | null> {
        return await this.repo.createProvider(dto);
    }

    async updateProvider(id: number, dto: ProviderCompanyDTO): Promise<ProviderCompany | null> {
        return await this.repo.updateProvider(id, dto);
    }

    async deleteProvider(id: number): Promise<boolean> {
        return await this.repo.deleteProvider(id);
    }

    async getSolvers(): Promise<SolverOption[]> {
        return await this.repo.getSolvers();
    }
}
