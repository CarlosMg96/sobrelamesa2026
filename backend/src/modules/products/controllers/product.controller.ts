import fs from "fs";
import path from "path";
import { Request, Response } from "express";
import { sendResponse } from "../../../core/response";
import { AuthRequest } from "../../../middlewares/auth";
import {
    ALLOWED_MANUAL_STOCK_MOVEMENTS,
    DEFAULT_PRODUCT_IMAGE,
} from "../../../constants/product_stock";
import {
    AuditActor,
    CreateProductDTO,
    ProviderCompanyDTO,
    UpdateProductDTO,
} from "../interfaces/products";
import { ProductService } from "../services/product.service";

const UPLOADS_PRODUCTS_DIR = path.resolve(process.cwd(), "uploads", "productos");

const MIME_TO_EXT: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
};

export class ProductController {
    constructor(private readonly service: ProductService) {}

    private getActor(req: AuthRequest): AuditActor {
        return {
            id: req.user?.id || 0,
            name: req.user?.email || "Sistema",
        };
    }

    async getListProducts(req: Request, res: Response) {
        try {
            const pageNumber = Number(req.query.pageNumber) || 1;
            const pageLength = Number(req.query.pageLength) || 10;
            const search = req.query.search ? String(req.query.search) : undefined;
            const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
            const subcategoryId = req.query.subcategoryId ? Number(req.query.subcategoryId) : undefined;
            const providerId = req.query.providerId ? Number(req.query.providerId) : undefined;
            const sortColumn = req.query.sortColumn ? String(req.query.sortColumn) : undefined;
            const rawOrder = req.query.sortOrder ? String(req.query.sortOrder).toUpperCase() : "ASC";
            const sortOrder = rawOrder === "DESC" ? "DESC" : "ASC";

            const result = await this.service.getListProducts({
                pageNumber,
                pageLength,
                search,
                categoryId,
                subcategoryId,
                providerId,
                sortColumn,
                sortOrder,
            });
            return sendResponse(res, 200, "Products list", result);
        } catch (error) {
            console.error("Error in getListProducts", error);
            return sendResponse(res, 500, "Error getting products list", error);
        }
    }

    async getAllProducts(req: Request, res: Response) {
        try {
            const products = await this.service.getAllActiveProducts();
            return sendResponse(res, 200, "All active products", products);
        } catch (error) {
            console.error("Error in getAllProducts", error);
            return sendResponse(res, 500, "Error getting all products", error);
        }
    }

    async getStatistics(req: Request, res: Response) {
        try {
            const stats = await this.service.getInventoryStatistics();
            return sendResponse(res, 200, "Inventory statistics", stats);
        } catch (error) {
            console.error("Error in getStatistics", error);
            return sendResponse(res, 500, "Error getting inventory statistics", error);
        }
    }

    async checkAvailability(req: Request, res: Response) {
        try {
            const { productIds, startDate, endDate, eventId } = req.body;
            if (!Array.isArray(productIds) || productIds.length === 0 || !startDate || !endDate) {
                return sendResponse(res, 400, "Missing required parameters: productIds, startDate, endDate");
            }
            const availability = await this.service.checkStockAvailability(
                productIds.map(Number),
                String(startDate),
                String(endDate),
                eventId ? Number(eventId) : undefined
            );
            return sendResponse(res, 200, "Product availability", availability);
        } catch (error) {
            console.error("Error in checkAvailability", error);
            return sendResponse(res, 500, "Error checking availability", error);
        }
    }

    async getProductById(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid product id");
            }
            const result = await this.service.getProductById(id);
            if (!result) {
                return sendResponse(res, 404, "Product not found");
            }
            return sendResponse(res, 200, "Product", result);
        } catch (error) {
            console.error("Error in getProductById", error);
            return sendResponse(res, 500, "Error getting product", error);
        }
    }

    async createProduct(req: AuthRequest, res: Response) {
        try {
            const {
                clave,
                producto,
                stock = 0,
                medidas,
                categoria_producto_id,
                subcategoria_id = 0,
                precio_renta = 0,
                reparacion = 0,
                imagen = DEFAULT_PRODUCT_IMAGE,
                precio_reposicion = 0,
                dias_mantenimiento = 0,
                costo = 0,
                deposito_garantia = 0,
                costo_sin_iva = 0,
                list_proveedores,
            } = req.body;

            if (!producto || !String(producto).trim()) {
                return sendResponse(res, 400, "El nombre del producto es requerido");
            }

            if (categoria_producto_id == null || Number(categoria_producto_id) <= 0) {
                return sendResponse(res, 400, "La categoría es requerida");
            }

            const numericChecks = [
                stock,
                subcategoria_id,
                precio_renta,
                reparacion,
                precio_reposicion,
                dias_mantenimiento,
                costo,
                deposito_garantia,
                costo_sin_iva,
            ];
            if (numericChecks.some(v => Number(v) < 0 || Number.isNaN(Number(v)))) {
                return sendResponse(res, 400, "Valores numéricos inválidos");
            }

            const dto: CreateProductDTO = {
                clave: clave != null ? String(clave).trim() : null,
                producto: String(producto).trim(),
                stock: Number(stock) || 0,
                medidas: medidas != null ? String(medidas).trim() : null,
                categoria_producto_id: Number(categoria_producto_id),
                subcategoria_id: Number(subcategoria_id) || 0,
                precio_renta: Number(precio_renta) || 0,
                reparacion: Number(reparacion) || 0,
                imagen: imagen ? String(imagen) : DEFAULT_PRODUCT_IMAGE,
                precio_reposicion: Number(precio_reposicion) || 0,
                dias_mantenimiento: Number(dias_mantenimiento) || 0,
                costo: Number(costo) || 0,
                deposito_garantia: Number(deposito_garantia) || 0,
                costo_sin_iva: Number(costo_sin_iva) || 0,
                list_proveedores: Array.isArray(list_proveedores) ? list_proveedores : undefined,
            };

            const result = await this.service.createProduct(dto, this.getActor(req));
            if (!result) {
                return sendResponse(res, 400, "Error creating product");
            }
            return sendResponse(res, 200, "Product created", result);
        } catch (error) {
            console.error("Error in createProduct", error);
            return sendResponse(res, 500, "Error in createProduct", error);
        }
    }

    async updateProduct(req: AuthRequest, res: Response) {
        try {
            const id = Number(req.params.id || req.body?.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid product id");
            }

            const body = req.body || {};
            if (body.producto !== undefined && !String(body.producto).trim()) {
                return sendResponse(res, 400, "El nombre del producto es requerido");
            }

            const numericFields = [
                "stock",
                "categoria_producto_id",
                "subcategoria_id",
                "precio_renta",
                "reparacion",
                "precio_reposicion",
                "dias_mantenimiento",
                "costo",
                "deposito_garantia",
                "costo_sin_iva",
            ];
            for (const f of numericFields) {
                if (body[f] !== undefined && (Number(body[f]) < 0 || Number.isNaN(Number(body[f])))) {
                    return sendResponse(res, 400, `Valor inválido para ${f}`);
                }
            }

            const dto: UpdateProductDTO = {
                id,
                ...(body.clave !== undefined ? { clave: body.clave ? String(body.clave).trim() : null } : {}),
                ...(body.producto !== undefined ? { producto: String(body.producto).trim() } : {}),
                ...(body.stock !== undefined ? { stock: Number(body.stock) } : {}),
                ...(body.medidas !== undefined ? { medidas: body.medidas ? String(body.medidas).trim() : null } : {}),
                ...(body.categoria_producto_id !== undefined ? { categoria_producto_id: Number(body.categoria_producto_id) } : {}),
                ...(body.subcategoria_id !== undefined ? { subcategoria_id: Number(body.subcategoria_id) } : {}),
                ...(body.precio_renta !== undefined ? { precio_renta: Number(body.precio_renta) } : {}),
                ...(body.reparacion !== undefined ? { reparacion: Number(body.reparacion) } : {}),
                ...(body.imagen !== undefined ? { imagen: body.imagen ? String(body.imagen) : DEFAULT_PRODUCT_IMAGE } : {}),
                ...(body.precio_reposicion !== undefined ? { precio_reposicion: Number(body.precio_reposicion) } : {}),
                ...(body.dias_mantenimiento !== undefined ? { dias_mantenimiento: Number(body.dias_mantenimiento) } : {}),
                ...(body.costo !== undefined ? { costo: Number(body.costo) } : {}),
                ...(body.deposito_garantia !== undefined ? { deposito_garantia: Number(body.deposito_garantia) } : {}),
                ...(body.costo_sin_iva !== undefined ? { costo_sin_iva: Number(body.costo_sin_iva) } : {}),
                ...(Array.isArray(body.list_proveedores) ? { list_proveedores: body.list_proveedores } : {}),
            };

            const result = await this.service.updateProduct(dto, this.getActor(req));
            if (!result) {
                return sendResponse(res, 404, "Product not found or could not be updated");
            }
            return sendResponse(res, 200, "Product updated", result);
        } catch (error) {
            console.error("Error in updateProduct", error);
            return sendResponse(res, 500, "Error updating product", error);
        }
    }

    async uploadProductImage(req: AuthRequest, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid product id");
            }

            if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
                return sendResponse(res, 400, "No image binary received");
            }

            const contentType = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
            const ext = MIME_TO_EXT[contentType];
            if (!ext) {
                return sendResponse(res, 400, "Formato de imagen no soportado. Usa JPG, PNG, WEBP o GIF.");
            }

            const mode = String(req.query.mode || "edit");
            const rand = Math.floor(Math.random() * 20) + 1;
            const filename = mode === "create" ? `${id}.${ext}` : `${id}-${rand}-.${ext}`;

            fs.mkdirSync(UPLOADS_PRODUCTS_DIR, { recursive: true });
            const filePath = path.join(UPLOADS_PRODUCTS_DIR, filename);
            fs.writeFileSync(filePath, req.body);

            const updated = await this.service.updateProductImage(id, filename);
            if (!updated) {
                return sendResponse(res, 404, "Product not found");
            }

            return sendResponse(res, 200, "Image uploaded", { imagen: filename });
        } catch (error) {
            console.error("Error in uploadProductImage", error);
            return sendResponse(res, 500, "Error uploading image", error);
        }
    }

    async getProductImage(req: Request, res: Response) {
        try {
            const rawFilename = String(req.params.filename || "");
            const safeName = path.basename(rawFilename);
            if (!safeName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
                return res.status(400).end();
            }

            const filePath = path.join(UPLOADS_PRODUCTS_DIR, safeName);
            if (!fs.existsSync(filePath)) {
                return res.status(404).end();
            }

            return res.sendFile(filePath);
        } catch (error) {
            console.error("Error in getProductImage", error);
            return res.status(500).end();
        }
    }

    async deleteProduct(req: AuthRequest, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid product id");
            }
            const result = await this.service.deleteProduct(id, this.getActor(req));
            if (!result) {
                return sendResponse(res, 404, "Product not found");
            }
            return sendResponse(res, 200, "Product archived", result);
        } catch (error) {
            console.error("Error in deleteProduct", error);
            return sendResponse(res, 500, "Error deleting product", error);
        }
    }

    async duplicateProduct(req: AuthRequest, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid product id");
            }
            const result = await this.service.duplicateProduct(id, this.getActor(req));
            if (!result) {
                return sendResponse(res, 404, "Product not found");
            }
            return sendResponse(res, 200, "Product duplicated", result);
        } catch (error) {
            console.error("Error in duplicateProduct", error);
            return sendResponse(res, 500, "Error duplicating product", error);
        }
    }

    // Stock & History
    async changeStock(req: AuthRequest, res: Response) {
        try {
            const id = Number(req.params.id);
            const { cantidad_productos, tipo_nota, comentario_historial } = req.body || {};

            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid product id");
            }
            if (cantidad_productos == null || Number(cantidad_productos) < 0 || Number.isNaN(Number(cantidad_productos))) {
                return sendResponse(res, 400, "Cantidad de stock inválida");
            }
            const tipoNum = Number(tipo_nota);
            if (!ALLOWED_MANUAL_STOCK_MOVEMENTS.includes(tipoNum)) {
                return sendResponse(res, 400, "Tipo de movimiento inválido");
            }

            const result = await this.service.changeStock(
                {
                    producto_id: id,
                    cantidad_productos: Number(cantidad_productos),
                    tipo_nota: tipoNum,
                    comentario_historial: comentario_historial ? String(comentario_historial).slice(0, 255) : null,
                },
                this.getActor(req)
            );

            if (!result.updated) {
                return sendResponse(res, 400, result.message);
            }
            return sendResponse(res, 200, result.message, result.product);
        } catch (error) {
            console.error("Error in changeStock", error);
            return sendResponse(res, 500, "Error changing stock", error);
        }
    }

    async getProductHistory(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid product id");
            }
            const history = await this.service.getProductHistory(id);
            if (!history) {
                return sendResponse(res, 404, "Product not found");
            }
            return sendResponse(res, 200, "Product history", history);
        } catch (error) {
            console.error("Error in getProductHistory", error);
            return sendResponse(res, 500, "Error getting product history", error);
        }
    }

    // Product <-> Providers
    async getProductProviders(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid product id");
            }
            const providers = await this.service.getProductProviders(id);
            return sendResponse(res, 200, "Product providers", providers);
        } catch (error) {
            console.error("Error in getProductProviders", error);
            return sendResponse(res, 500, "Error getting product providers", error);
        }
    }

    async upsertProductProvider(req: Request, res: Response) {
        try {
            const productId = Number(req.params.id);
            const { proveedor_id, precio_compra = 0 } = req.body || {};
            if (!productId || productId <= 0 || !Number(proveedor_id) || Number(proveedor_id) <= 0) {
                return sendResponse(res, 400, "Producto y proveedor son requeridos");
            }
            if (Number(precio_compra) < 0 || Number.isNaN(Number(precio_compra))) {
                return sendResponse(res, 400, "Precio de compra inválido");
            }
            const link = await this.service.upsertProductProvider(
                productId,
                Number(proveedor_id),
                Number(precio_compra) || 0
            );
            if (!link) {
                return sendResponse(res, 400, "No se pudo asociar el proveedor");
            }
            return sendResponse(res, 200, "Provider linked", link);
        } catch (error) {
            console.error("Error in upsertProductProvider", error);
            return sendResponse(res, 500, "Error linking provider", error);
        }
    }

    async deleteProductProvider(req: Request, res: Response) {
        try {
            const provProdId = Number(req.params.provProdId);
            if (!provProdId || provProdId <= 0) {
                return sendResponse(res, 400, "Invalid relation id");
            }
            const deleted = await this.service.deleteProductProvider(provProdId);
            if (!deleted) {
                return sendResponse(res, 404, "Relation not found");
            }
            return sendResponse(res, 200, "Provider unlinked", { id: provProdId });
        } catch (error) {
            console.error("Error in deleteProductProvider", error);
            return sendResponse(res, 500, "Error unlinking provider", error);
        }
    }

    async getProviderProductPrice(req: Request, res: Response) {
        try {
            const productId = Number(req.params.id);
            const providerId = Number(req.params.providerId);
            if (!providerId || providerId <= 0) {
                return sendResponse(res, 400, "Invalid provider id");
            }
            const data = await this.service.getProviderProductPrice(productId || 0, providerId);
            return sendResponse(res, 200, "Provider purchase price", data);
        } catch (error) {
            console.error("Error in getProviderProductPrice", error);
            return sendResponse(res, 500, "Error getting purchase price", error);
        }
    }

    // Categories CRUD
    async getCategories(req: Request, res: Response) {
        try {
            const categories = await this.service.getCategories();
            return sendResponse(res, 200, "Product categories", categories);
        } catch (error) {
            console.error("Error in getCategories", error);
            return sendResponse(res, 500, "Error getting categories", error);
        }
    }

    async createCategory(req: Request, res: Response) {
        try {
            const { categoria, dias_mantenimiento } = req.body || {};
            if (!categoria || !String(categoria).trim()) {
                return sendResponse(res, 400, "El nombre de la categoría es requerido");
            }
            const created = await this.service.createCategory(
                String(categoria),
                dias_mantenimiento !== undefined ? Number(dias_mantenimiento) : 0
            );
            if (!created) {
                return sendResponse(res, 400, "Error creating category");
            }
            return sendResponse(res, 200, "Category created", created);
        } catch (error) {
            console.error("Error in createCategory", error);
            return sendResponse(res, 500, "Error creating category", error);
        }
    }

    async updateCategory(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            const { categoria, dias_mantenimiento } = req.body || {};
            if (!id || id <= 0 || !categoria || !String(categoria).trim()) {
                return sendResponse(res, 400, "ID y nombre de categoría son requeridos");
            }
            const updated = await this.service.updateCategory(
                id,
                String(categoria),
                dias_mantenimiento !== undefined ? Number(dias_mantenimiento) : undefined
            );
            if (!updated) {
                return sendResponse(res, 404, "Category not found");
            }
            return sendResponse(res, 200, "Category updated", updated);
        } catch (error) {
            console.error("Error in updateCategory", error);
            return sendResponse(res, 500, "Error updating category", error);
        }
    }

    async deleteCategory(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid category id");
            }
            const deleted = await this.service.deleteCategory(id);
            if (!deleted) {
                return sendResponse(res, 404, "Category not found");
            }
            return sendResponse(res, 200, "Category deleted", { id });
        } catch (error) {
            console.error("Error in deleteCategory", error);
            return sendResponse(res, 500, "Error deleting category", error);
        }
    }

    // Subcategories CRUD
    async getSubcategories(req: Request, res: Response) {
        try {
            const subcategories = await this.service.getSubcategories();
            return sendResponse(res, 200, "Product subcategories", subcategories);
        } catch (error) {
            console.error("Error in getSubcategories", error);
            return sendResponse(res, 500, "Error getting subcategories", error);
        }
    }

    async createSubcategory(req: Request, res: Response) {
        try {
            const { sub_categoria } = req.body || {};
            if (!sub_categoria || !String(sub_categoria).trim()) {
                return sendResponse(res, 400, "El nombre de la subcategoría es requerido");
            }
            const created = await this.service.createSubcategory(String(sub_categoria));
            if (!created) {
                return sendResponse(res, 400, "Error creating subcategory");
            }
            return sendResponse(res, 200, "Subcategory created", created);
        } catch (error) {
            console.error("Error in createSubcategory", error);
            return sendResponse(res, 500, "Error creating subcategory", error);
        }
    }

    async updateSubcategory(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            const { sub_categoria } = req.body || {};
            if (!id || id <= 0 || !sub_categoria || !String(sub_categoria).trim()) {
                return sendResponse(res, 400, "ID y nombre de subcategoría son requeridos");
            }
            const updated = await this.service.updateSubcategory(id, String(sub_categoria));
            if (!updated) {
                return sendResponse(res, 404, "Subcategory not found");
            }
            return sendResponse(res, 200, "Subcategory updated", updated);
        } catch (error) {
            console.error("Error in updateSubcategory", error);
            return sendResponse(res, 500, "Error updating subcategory", error);
        }
    }

    async deleteSubcategory(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid subcategory id");
            }
            const deleted = await this.service.deleteSubcategory(id);
            if (!deleted) {
                return sendResponse(res, 404, "Subcategory not found");
            }
            return sendResponse(res, 200, "Subcategory deleted", { id });
        } catch (error) {
            console.error("Error in deleteSubcategory", error);
            return sendResponse(res, 500, "Error deleting subcategory", error);
        }
    }

    // Providers (Empresas) CRUD
    async getProviders(req: Request, res: Response) {
        try {
            const tipoCap = req.query.tipo_c_a_p ? Number(req.query.tipo_c_a_p) : undefined;
            const search = req.query.search ? String(req.query.search) : undefined;
            const providers = await this.service.getProviders(tipoCap, search);
            return sendResponse(res, 200, "Providers list", providers);
        } catch (error) {
            console.error("Error in getProviders", error);
            return sendResponse(res, 500, "Error getting providers", error);
        }
    }

    async createProvider(req: Request, res: Response) {
        try {
            const body = req.body || {};
            if (!body.empresa || !String(body.empresa).trim()) {
                return sendResponse(res, 400, "El nombre de la empresa / proveedor es requerido");
            }
            const dto: ProviderCompanyDTO = {
                empresa: String(body.empresa).trim(),
                clave_empresa: body.clave_empresa ? String(body.clave_empresa).trim() : null,
                rfc_empresa: body.rfc_empresa ? String(body.rfc_empresa).trim() : null,
                agente_empresa_id: body.agente_empresa_id ? Number(body.agente_empresa_id) : 4,
                direccion_empresa: body.direccion_empresa ? String(body.direccion_empresa).trim() : null,
                num_tel_empresa: body.num_tel_empresa ? String(body.num_tel_empresa).trim() : null,
                descuento_empresa: body.descuento_empresa ? Number(body.descuento_empresa) : 0,
                forma_pago_autorizada_empresa: body.forma_pago_autorizada_empresa ? Number(body.forma_pago_autorizada_empresa) : 1,
                tipo_empresa: body.tipo_empresa !== undefined ? Number(body.tipo_empresa) : 0,
                tipo_c_a_p: body.tipo_c_a_p ? Number(body.tipo_c_a_p) : 1,
                notas_empresa: body.notas_empresa ? String(body.notas_empresa).trim() : null,
            };
            const created = await this.service.createProvider(dto);
            if (!created) {
                return sendResponse(res, 400, "Error creating provider");
            }
            return sendResponse(res, 200, "Provider created", created);
        } catch (error) {
            console.error("Error in createProvider", error);
            return sendResponse(res, 500, "Error creating provider", error);
        }
    }

    async updateProvider(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            const body = req.body || {};
            if (!id || id <= 0 || !body.empresa || !String(body.empresa).trim()) {
                return sendResponse(res, 400, "ID y nombre de empresa son requeridos");
            }
            const dto: ProviderCompanyDTO = {
                empresa: String(body.empresa).trim(),
                clave_empresa: body.clave_empresa ? String(body.clave_empresa).trim() : null,
                rfc_empresa: body.rfc_empresa ? String(body.rfc_empresa).trim() : null,
                agente_empresa_id: body.agente_empresa_id ? Number(body.agente_empresa_id) : 4,
                direccion_empresa: body.direccion_empresa ? String(body.direccion_empresa).trim() : null,
                num_tel_empresa: body.num_tel_empresa ? String(body.num_tel_empresa).trim() : null,
                descuento_empresa: body.descuento_empresa ? Number(body.descuento_empresa) : 0,
                forma_pago_autorizada_empresa: body.forma_pago_autorizada_empresa ? Number(body.forma_pago_autorizada_empresa) : 1,
                tipo_empresa: body.tipo_empresa !== undefined ? Number(body.tipo_empresa) : 0,
                tipo_c_a_p: body.tipo_c_a_p ? Number(body.tipo_c_a_p) : 1,
                notas_empresa: body.notas_empresa ? String(body.notas_empresa).trim() : null,
            };
            const updated = await this.service.updateProvider(id, dto);
            if (!updated) {
                return sendResponse(res, 404, "Provider not found");
            }
            return sendResponse(res, 200, "Provider updated", updated);
        } catch (error) {
            console.error("Error in updateProvider", error);
            return sendResponse(res, 500, "Error updating provider", error);
        }
    }

    async deleteProvider(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Invalid provider id");
            }
            const deleted = await this.service.deleteProvider(id);
            if (!deleted) {
                return sendResponse(res, 404, "Provider not found");
            }
            return sendResponse(res, 200, "Provider deleted", { id });
        } catch (error) {
            console.error("Error in deleteProvider", error);
            return sendResponse(res, 500, "Error deleting provider", error);
        }
    }

    async getSolvers(req: Request, res: Response) {
        try {
            const solvers = await this.service.getSolvers();
            return sendResponse(res, 200, "Solvers list", solvers);
        } catch (error) {
            console.error("Error in getSolvers", error);
            return sendResponse(res, 500, "Error getting solvers", error);
        }
    }
}
