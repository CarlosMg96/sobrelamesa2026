import { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { db } from "../../../config/database";
import { ACTIVE_RESERVED_EVENT_STATUSES, ProductCategoryId, RecordStatus } from "../../../constants";
import {
    CompanyRelationType,
    DEFAULT_PRODUCT_IMAGE,
    PROVIDER_COMPANY_TYPES,
    ProductLogAction,
    StockMovementType,
} from "../../../constants/product_stock";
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
import { ProductMapper } from "../mappers/product.mapper";
import { ProductRepository } from "./product.repository";

export class ProductRepositoryMySQL implements ProductRepository {
    private async resolveActorName(conn: PoolConnection, actor: AuditActor): Promise<string> {
        try {
            const [rows] = await conn.query<RowDataPacket[]>(
                `SELECT name FROM users WHERE id = ? LIMIT 1`,
                [actor.id]
            );
            if (rows.length && rows[0].name) {
                return String(rows[0].name);
            }
        } catch {
            // Fallback to actor.name
        }
        return actor.name || `Usuario #${actor.id}`;
    }

    private async insertProductLog(
        conn: PoolConnection,
        productId: number,
        action: string,
        newData: unknown | null,
        oldData: unknown | null,
        actorName: string
    ): Promise<void> {
        const sql = `
            INSERT INTO producto_logs (producto_id, accion, nueva_dato, viejo_dato, creado_por, fecha_registro)
            VALUES (?, ?, ?, ?, ?, NOW())
        `;
        await conn.query(sql, [
            productId,
            action,
            newData !== null ? JSON.stringify(newData) : null,
            oldData !== null ? JSON.stringify(oldData) : null,
            actorName,
        ]);
    }

    private async deduplicateProductProviders(conn: PoolConnection, productId: number): Promise<void> {
        const [rows] = await conn.query<RowDataPacket[]>(
            `SELECT id, proveedor_id FROM proveedor_producto WHERE producto_id = ? ORDER BY id DESC`,
            [productId]
        );
        const seen = new Set<number>();
        const duplicateIds: number[] = [];
        for (const r of rows) {
            const provId = Number(r.proveedor_id);
            if (seen.has(provId)) {
                duplicateIds.push(Number(r.id));
            } else {
                seen.add(provId);
            }
        }
        if (duplicateIds.length > 0) {
            await conn.query(`DELETE FROM proveedor_producto WHERE id IN (?)`, [duplicateIds]);
        }
    }

    async getListProducts(filters: ProductListFilters): Promise<ProductListResponse | null> {
        const pageNumber = Math.max(1, Number(filters.pageNumber) || 1);
        const pageLength = Math.max(1, Math.min(200, Number(filters.pageLength) || 10));
        const offset = (pageNumber - 1) * pageLength;

        const whereClauses: string[] = ['p.status = ?'];
        const queryParams: unknown[] = [RecordStatus.Active];

        if (filters.search && filters.search.trim()) {
            const s = `%${filters.search.trim()}%`;
            whereClauses.push('(p.producto LIKE ? OR p.clave LIKE ? OR cp.categoria LIKE ? OR sc.sub_categoria LIKE ?)');
            queryParams.push(s, s, s, s);
        }

        if (filters.categoryId && Number(filters.categoryId) > 0) {
            whereClauses.push('p.categoria_producto_id = ?');
            queryParams.push(Number(filters.categoryId));
        }

        if (filters.subcategoryId && Number(filters.subcategoryId) > 0) {
            whereClauses.push('p.subcategoria_id = ?');
            queryParams.push(Number(filters.subcategoryId));
        }

        if (filters.providerId && Number(filters.providerId) > 0) {
            whereClauses.push('EXISTS (SELECT 1 FROM proveedor_producto pp WHERE pp.producto_id = p.id AND pp.proveedor_id = ?)');
            queryParams.push(Number(filters.providerId));
        }

        const whereSql = whereClauses.join(' AND ');

        const sortOrder = filters.sortOrder === 'DESC' ? 'DESC' : 'ASC';
        let orderBySql = `p.producto ${sortOrder}`;
        switch (filters.sortColumn) {
            case 'clave':
                orderBySql = `p.clave ${sortOrder}`;
                break;
            case 'producto':
                orderBySql = `p.producto ${sortOrder}`;
                break;
            case 'categoria':
                orderBySql = `cp.categoria ${sortOrder}, sc.sub_categoria ${sortOrder}`;
                break;
            case 'precio_renta':
                orderBySql = `p.precio_renta ${sortOrder}`;
                break;
            case 'precio_reposicion':
                orderBySql = `p.precio_reposicion ${sortOrder}`;
                break;
            case 'stock':
                orderBySql = `p.stock ${sortOrder}`;
                break;
            case 'id':
                orderBySql = `p.id ${sortOrder}`;
                break;
            default:
                orderBySql = `p.producto ASC`;
                break;
        }

        const sql = `
            SELECT p.*, cp.categoria, sc.sub_categoria
            FROM producto p
            LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
            LEFT JOIN sub_categorias sc ON sc.id = p.subcategoria_id
            WHERE ${whereSql}
            ORDER BY ${orderBySql}
            LIMIT ? OFFSET ?
        `;

        const totalSql = `
            SELECT COUNT(*) AS total
            FROM producto p
            LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
            LEFT JOIN sub_categorias sc ON sc.id = p.subcategoria_id
            WHERE ${whereSql}
        `;

        try {
            const [[rows], [totalRows]] = await Promise.all([
                db.query<RowDataPacket[]>(sql, [...queryParams, pageLength, offset]),
                db.query<RowDataPacket[]>(totalSql, queryParams),
            ]);

            const products: Product[] = rows.map(row => ProductMapper.toDomain(row));
            const total = Number(totalRows[0]?.total) || 0;

            return {
                data: products,
                pagination: {
                    total,
                    current_page: pageNumber,
                    per_page: pageLength,
                    total_pages: Math.ceil(total / pageLength) || 1,
                },
            };
        } catch (error) {
            console.error('Error en getListProducts:', error);
            return null;
        }
    }

    async getAllActiveProducts(): Promise<Product[]> {
        const sql = `
            SELECT p.*, cp.categoria, sc.sub_categoria
            FROM producto p
            LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
            LEFT JOIN sub_categorias sc ON sc.id = p.subcategoria_id
            WHERE p.status = ?
            ORDER BY p.producto ASC
        `;
        try {
            const [rows] = await db.query<RowDataPacket[]>(sql, [RecordStatus.Active]);
            return rows.map(r => ProductMapper.toDomain(r));
        } catch (error) {
            console.error('Error en getAllActiveProducts:', error);
            return [];
        }
    }

    async getInventoryStatistics(): Promise<ProductStatistics> {
        const sql = `
            SELECT
                COUNT(*) AS totalProducts,
                COALESCE(SUM(precio_renta * stock), 0) AS totalValueRent,
                COALESCE(SUM(precio_reposicion * stock), 0) AS totalValueReposicion,
                COALESCE(SUM(stock), 0) AS totalUnits
            FROM producto
            WHERE status = ?
              AND categoria_producto_id != ?
        `;
        try {
            const [rows] = await db.query<RowDataPacket[]>(sql, [
                RecordStatus.Active,
                ProductCategoryId.Servicios,
            ]);
            const row = rows[0];
            return {
                totalProducts: Number(row?.totalProducts) || 0,
                totalValueRent: Number(row?.totalValueRent) || 0,
                totalValueReposicion: Number(row?.totalValueReposicion) || 0,
                totalUnits: Number(row?.totalUnits) || 0,
            };
        } catch (error) {
            console.error('Error en getInventoryStatistics:', error);
            return {
                totalProducts: 0,
                totalValueRent: 0,
                totalValueReposicion: 0,
                totalUnits: 0,
            };
        }
    }

    async getProductById(id: number): Promise<Product | null> {
        const sql = `
            SELECT p.*, cp.categoria, sc.sub_categoria
            FROM producto p
            LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
            LEFT JOIN sub_categorias sc ON sc.id = p.subcategoria_id
            WHERE p.id = ?
        `;
        try {
            const [rows] = await db.query<RowDataPacket[]>(sql, [id]);
            if (!rows.length) return null;
            const product = ProductMapper.toDomain(rows[0]);
            product.proveedores = await this.getProductProviders(id);
            return product;
        } catch (error) {
            console.error('Error en getProductById:', error);
            return null;
        }
    }

    async createProduct(data: CreateProductDTO, actor: AuditActor): Promise<Product | null> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const insertSql = `
                INSERT INTO producto (
                    clave, producto, stock, medidas, categoria_producto_id, subcategoria_id,
                    precio_renta, reparacion, imagen, precio_reposicion, dias_mantenimiento,
                    costo, deposito_garantia, costo_sin_iva, status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
            `;

            const values = [
                data.clave ?? null,
                data.producto,
                Number(data.stock) || 0,
                data.medidas ?? null,
                Number(data.categoria_producto_id) || 1,
                Number(data.subcategoria_id) || 0,
                Number(data.precio_renta) || 0,
                Number(data.reparacion) || 0,
                data.imagen || DEFAULT_PRODUCT_IMAGE,
                Number(data.precio_reposicion) || 0,
                Number(data.dias_mantenimiento) || 0,
                Number(data.costo) || 0,
                Number(data.deposito_garantia) || 0,
                Number(data.costo_sin_iva) || 0,
                RecordStatus.Active,
            ];

            const [result] = await conn.query<ResultSetHeader>(insertSql, values);
            const newId = result.insertId;
            if (!newId) {
                await conn.rollback();
                return null;
            }

            if (Array.isArray(data.list_proveedores) && data.list_proveedores.length > 0) {
                for (const prov of data.list_proveedores) {
                    const provId = Number(prov.proveedor_id);
                    if (provId > 0) {
                        await conn.query(
                            `INSERT INTO proveedor_producto (producto_id, proveedor_id, precio_compra, created_at, updated_at)
                             VALUES (?, ?, ?, NOW(), NOW())`,
                            [newId, provId, Number(prov.precio_compra) || 0]
                        );
                    }
                }
                await this.deduplicateProductProviders(conn, newId);
            }

            // Initial stock history entry (matches legacy form_add_producto)
            await conn.query(
                `INSERT INTO historial_productos (
                    producto_id, cantidad_productos, created_for, tipo_nota, evento_id, comentario_historial, stock_acumulado, created_at, updated_at
                ) VALUES (?, ?, ?, ?, 0, ?, ?, NOW(), NOW())`,
                [
                    newId,
                    Number(data.stock) || 0,
                    actor.id,
                    StockMovementType.Purchase,
                    'Registro inicial de producto',
                    Number(data.stock) || 0,
                ]
            );

            const [createdRows] = await conn.query<RowDataPacket[]>(
                `SELECT p.*, cp.categoria, sc.sub_categoria
                 FROM producto p
                 LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
                 LEFT JOIN sub_categorias sc ON sc.id = p.subcategoria_id
                 WHERE p.id = ?`,
                [newId]
            );

            const actorName = await this.resolveActorName(conn, actor);
            await this.insertProductLog(
                conn,
                newId,
                ProductLogAction.Create,
                createdRows[0] || { id: newId, ...data },
                null,
                actorName
            );

            await conn.commit();
            return createdRows.length ? ProductMapper.toDomain(createdRows[0]) : null;
        } catch (error) {
            await conn.rollback();
            console.error('Error en createProduct:', error);
            return null;
        } finally {
            conn.release();
        }
    }

    async updateProduct(data: UpdateProductDTO, actor: AuditActor): Promise<Product | null> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [existingRows] = await conn.query<RowDataPacket[]>(
                `SELECT * FROM producto WHERE id = ? LIMIT 1`,
                [data.id]
            );
            if (!existingRows.length) {
                await conn.rollback();
                return null;
            }
            const oldProduct = existingRows[0];

            const newStock = data.stock !== undefined ? Number(data.stock) : Number(oldProduct.stock);

            const updateSql = `
                UPDATE producto SET
                    clave = ?,
                    producto = ?,
                    stock = ?,
                    medidas = ?,
                    categoria_producto_id = ?,
                    subcategoria_id = ?,
                    precio_renta = ?,
                    reparacion = ?,
                    imagen = ?,
                    precio_reposicion = ?,
                    dias_mantenimiento = ?,
                    costo = ?,
                    deposito_garantia = ?,
                    costo_sin_iva = ?,
                    updated_at = NOW()
                WHERE id = ?
            `;

            const values = [
                data.clave !== undefined ? data.clave : oldProduct.clave,
                data.producto !== undefined ? data.producto : oldProduct.producto,
                newStock,
                data.medidas !== undefined ? data.medidas : oldProduct.medidas,
                data.categoria_producto_id !== undefined ? Number(data.categoria_producto_id) : Number(oldProduct.categoria_producto_id),
                data.subcategoria_id !== undefined ? Number(data.subcategoria_id) : Number(oldProduct.subcategoria_id),
                data.precio_renta !== undefined ? Number(data.precio_renta) : Number(oldProduct.precio_renta),
                data.reparacion !== undefined ? Number(data.reparacion) : Number(oldProduct.reparacion),
                data.imagen !== undefined ? data.imagen : oldProduct.imagen,
                data.precio_reposicion !== undefined ? Number(data.precio_reposicion) : Number(oldProduct.precio_reposicion),
                data.dias_mantenimiento !== undefined ? Number(data.dias_mantenimiento) : Number(oldProduct.dias_mantenimiento),
                data.costo !== undefined ? Number(data.costo) : Number(oldProduct.costo),
                data.deposito_garantia !== undefined ? Number(data.deposito_garantia) : Number(oldProduct.deposito_garantia),
                data.costo_sin_iva !== undefined ? Number(data.costo_sin_iva) : Number(oldProduct.costo_sin_iva),
                data.id,
            ];

            await conn.query(updateSql, values);

            if (Array.isArray(data.list_proveedores)) {
                for (const prov of data.list_proveedores) {
                    const provId = Number(prov.proveedor_id);
                    if (provId <= 0) continue;
                    const [existingProv] = await conn.query<RowDataPacket[]>(
                        `SELECT id FROM proveedor_producto WHERE proveedor_id = ? AND producto_id = ? LIMIT 1`,
                        [provId, data.id]
                    );
                    if (existingProv.length) {
                        await conn.query(
                            `UPDATE proveedor_producto SET precio_compra = ?, updated_at = NOW() WHERE id = ?`,
                            [Number(prov.precio_compra) || 0, existingProv[0].id]
                        );
                    } else {
                        await conn.query(
                            `INSERT INTO proveedor_producto (producto_id, proveedor_id, precio_compra, created_at, updated_at)
                             VALUES (?, ?, ?, NOW(), NOW())`,
                            [data.id, provId, Number(prov.precio_compra) || 0]
                        );
                    }
                }
                await this.deduplicateProductProviders(conn, data.id);
            }

            // Record history if stock changed during edit (legacy rule)
            const oldStock = Number(oldProduct.stock) || 0;
            if (oldStock !== newStock) {
                const delta = oldStock > 0 ? newStock - oldStock : newStock + oldStock;
                await conn.query(
                    `INSERT INTO historial_productos (
                        producto_id, cantidad_productos, created_for, tipo_nota, evento_id, stock_acumulado, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, 0, ?, NOW(), NOW())`,
                    [data.id, delta, actor.id, StockMovementType.Purchase, newStock]
                );
            }

            const [updatedRows] = await conn.query<RowDataPacket[]>(
                `SELECT p.*, cp.categoria, sc.sub_categoria
                 FROM producto p
                 LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
                 LEFT JOIN sub_categorias sc ON sc.id = p.subcategoria_id
                 WHERE p.id = ?`,
                [data.id]
            );

            const actorName = await this.resolveActorName(conn, actor);
            await this.insertProductLog(
                conn,
                data.id,
                ProductLogAction.Edit,
                updatedRows[0],
                oldProduct,
                actorName
            );

            await conn.commit();
            return updatedRows.length ? ProductMapper.toDomain(updatedRows[0]) : null;
        } catch (error) {
            await conn.rollback();
            console.error('Error en updateProduct:', error);
            return null;
        } finally {
            conn.release();
        }
    }

    async updateProductImage(id: number, filename: string): Promise<boolean> {
        try {
            const [result] = await db.query<ResultSetHeader>(
                `UPDATE producto SET imagen = ?, updated_at = NOW() WHERE id = ?`,
                [filename, id]
            );
            return result.affectedRows > 0;
        } catch (error) {
            console.error('Error en updateProductImage:', error);
            return false;
        }
    }

    async deleteProduct(id: number, actor: AuditActor): Promise<Product | null> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [rows] = await conn.query<RowDataPacket[]>(
                `SELECT * FROM producto WHERE id = ? LIMIT 1`,
                [id]
            );
            if (!rows.length) {
                await conn.rollback();
                return null;
            }
            const product = rows[0];

            await conn.query(
                `UPDATE producto SET status = ?, updated_at = NOW() WHERE id = ?`,
                [RecordStatus.Inactive, id]
            );

            const actorName = await this.resolveActorName(conn, actor);
            await this.insertProductLog(
                conn,
                id,
                ProductLogAction.Delete,
                null,
                product,
                actorName
            );

            await conn.commit();
            return ProductMapper.toDomain({ ...product, status: RecordStatus.Inactive });
        } catch (error) {
            await conn.rollback();
            console.error('Error en deleteProduct:', error);
            return null;
        } finally {
            conn.release();
        }
    }

    async duplicateProduct(id: number, actor: AuditActor): Promise<Product | null> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [rows] = await conn.query<RowDataPacket[]>(
                `SELECT * FROM producto WHERE id = ? LIMIT 1`,
                [id]
            );
            if (!rows.length) {
                await conn.rollback();
                return null;
            }
            const src = rows[0];

            const insertSql = `
                INSERT INTO producto (
                    clave, producto, stock, medidas, categoria_producto_id, subcategoria_id,
                    precio_renta, reparacion, imagen, precio_reposicion, dias_mantenimiento,
                    costo, deposito_garantia, costo_sin_iva, status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
            `;

            const values = [
                src.clave,
                src.producto,
                Number(src.stock) || 0,
                src.medidas,
                Number(src.categoria_producto_id) || 1,
                Number(src.subcategoria_id) || 0,
                Number(src.precio_renta) || 0,
                Number(src.reparacion) || 0,
                src.imagen || DEFAULT_PRODUCT_IMAGE,
                Number(src.precio_reposicion) || 0,
                Number(src.dias_mantenimiento) || 0,
                Number(src.costo) || 0,
                Number(src.deposito_garantia) || 0,
                Number(src.costo_sin_iva) || 0,
                RecordStatus.Active,
            ];

            const [result] = await conn.query<ResultSetHeader>(insertSql, values);
            const newId = result.insertId;
            if (!newId) {
                await conn.rollback();
                return null;
            }

            const [createdRows] = await conn.query<RowDataPacket[]>(
                `SELECT p.*, cp.categoria, sc.sub_categoria
                 FROM producto p
                 LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
                 LEFT JOIN sub_categorias sc ON sc.id = p.subcategoria_id
                 WHERE p.id = ?`,
                [newId]
            );

            const actorName = await this.resolveActorName(conn, actor);
            await this.insertProductLog(
                conn,
                newId,
                ProductLogAction.Duplicate,
                createdRows[0],
                null,
                actorName
            );

            await conn.commit();
            return createdRows.length ? ProductMapper.toDomain(createdRows[0]) : null;
        } catch (error) {
            await conn.rollback();
            console.error('Error en duplicateProduct:', error);
            return null;
        } finally {
            conn.release();
        }
    }

    async changeStock(
        dto: ChangeStockDTO,
        actor: AuditActor
    ): Promise<{ updated: boolean; message: string; product?: Product }> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [rows] = await conn.query<RowDataPacket[]>(
                `SELECT * FROM producto WHERE id = ? LIMIT 1`,
                [dto.producto_id]
            );
            if (!rows.length) {
                await conn.rollback();
                return { updated: false, message: 'Producto no encontrado' };
            }

            const existing = rows[0];
            const currentStock = Number(existing.stock) || 0;
            const newStock = Number(dto.cantidad_productos);

            if (currentStock === newStock) {
                await conn.rollback();
                return {
                    updated: false,
                    message: 'No se pudo realizar el cambio porque los valores coinciden',
                };
            }

            const delta = Math.abs(newStock - currentStock);

            let actionName: string = ProductLogAction.StockUpdate;
            if (dto.tipo_nota === StockMovementType.Purchase) {
                actionName = ProductLogAction.Purchase;
            } else if (dto.tipo_nota === StockMovementType.InternalLoss) {
                actionName = ProductLogAction.InternalLoss;
            }

            await conn.query(
                `UPDATE producto SET stock = ?, updated_at = NOW() WHERE id = ?`,
                [newStock, dto.producto_id]
            );

            await conn.query(
                `INSERT INTO historial_productos (
                    producto_id, cantidad_productos, created_for, tipo_nota, evento_id, comentario_historial, stock_acumulado, created_at, updated_at
                ) VALUES (?, ?, ?, ?, 0, ?, ?, NOW(), NOW())`,
                [
                    dto.producto_id,
                    delta,
                    actor.id,
                    dto.tipo_nota,
                    dto.comentario_historial || null,
                    newStock,
                ]
            );

            const [updatedRows] = await conn.query<RowDataPacket[]>(
                `SELECT p.*, cp.categoria, sc.sub_categoria
                 FROM producto p
                 LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
                 LEFT JOIN sub_categorias sc ON sc.id = p.subcategoria_id
                 WHERE p.id = ?`,
                [dto.producto_id]
            );

            const actorName = await this.resolveActorName(conn, actor);
            await this.insertProductLog(
                conn,
                dto.producto_id,
                actionName,
                updatedRows[0],
                newStock,
                actorName
            );

            await conn.commit();
            return {
                updated: true,
                message: 'El stock del producto se actualizó con éxito',
                product: updatedRows.length ? ProductMapper.toDomain(updatedRows[0]) : undefined,
            };
        } catch (error) {
            await conn.rollback();
            console.error('Error en changeStock:', error);
            return { updated: false, message: 'Error al actualizar el stock del producto' };
        } finally {
            conn.release();
        }
    }

    async getProductHistory(productId: number): Promise<ProductHistoryResponse | null> {
        try {
            const [[prodRows], [histRows], [logRows]] = await Promise.all([
                db.query<RowDataPacket[]>(`SELECT id, stock FROM producto WHERE id = ? LIMIT 1`, [productId]),
                db.query<RowDataPacket[]>(
                    `SELECT hp.*, u.name AS created_for_name
                     FROM historial_productos hp
                     LEFT JOIN users u ON u.id = hp.created_for
                     WHERE hp.producto_id = ?
                     ORDER BY hp.id DESC`,
                    [productId]
                ),
                db.query<RowDataPacket[]>(
                    `SELECT * FROM producto_logs WHERE producto_id = ? ORDER BY id DESC`,
                    [productId]
                ),
            ]);

            if (!prodRows.length) return null;

            return {
                historial: histRows.map(r => ProductMapper.toHistoryEntry(r)),
                logs: logRows.map(r => ProductMapper.toLogEntry(r)),
                stock_disponible: Number(prodRows[0].stock) || 0,
            };
        } catch (error) {
            console.error('Error en getProductHistory:', error);
            return null;
        }
    }

    async getProductProviders(productId: number): Promise<ProductProviderLink[]> {
        const sql = `
            SELECT
                pp.id AS prov_pro_id,
                pp.proveedor_id,
                pp.producto_id,
                pp.precio_compra,
                e.empresa,
                e.num_tel_empresa,
                e.descuento_empresa
            FROM proveedor_producto pp
            INNER JOIN empresas e ON e.id = pp.proveedor_id
            WHERE pp.producto_id = ?
              AND e.status_empresa = ?
            ORDER BY e.id DESC
        `;
        try {
            const [rows] = await db.query<RowDataPacket[]>(sql, [productId, RecordStatus.Active]);
            return rows.map(r => ProductMapper.toProductProviderLink(r));
        } catch (error) {
            console.error('Error en getProductProviders:', error);
            return [];
        }
    }

    async upsertProductProvider(
        productId: number,
        proveedorId: number,
        precioCompra: number
    ): Promise<ProductProviderLink | null> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [existing] = await conn.query<RowDataPacket[]>(
                `SELECT id FROM proveedor_producto WHERE producto_id = ? AND proveedor_id = ? LIMIT 1`,
                [productId, proveedorId]
            );

            let linkId: number;
            if (existing.length) {
                linkId = Number(existing[0].id);
                await conn.query(
                    `UPDATE proveedor_producto SET precio_compra = ?, updated_at = NOW() WHERE id = ?`,
                    [precioCompra, linkId]
                );
            } else {
                const [res] = await conn.query<ResultSetHeader>(
                    `INSERT INTO proveedor_producto (producto_id, proveedor_id, precio_compra, created_at, updated_at)
                     VALUES (?, ?, ?, NOW(), NOW())`,
                    [productId, proveedorId, precioCompra]
                );
                linkId = res.insertId;
            }

            await this.deduplicateProductProviders(conn, productId);

            const [rows] = await conn.query<RowDataPacket[]>(
                `SELECT
                    pp.id AS prov_pro_id,
                    pp.proveedor_id,
                    pp.producto_id,
                    pp.precio_compra,
                    e.empresa,
                    e.num_tel_empresa,
                    e.descuento_empresa
                 FROM proveedor_producto pp
                 INNER JOIN empresas e ON e.id = pp.proveedor_id
                 WHERE pp.id = ? LIMIT 1`,
                [linkId]
            );

            await conn.commit();
            return rows.length ? ProductMapper.toProductProviderLink(rows[0]) : null;
        } catch (error) {
            await conn.rollback();
            console.error('Error en upsertProductProvider:', error);
            return null;
        } finally {
            conn.release();
        }
    }

    async deleteProductProvider(provProdId: number): Promise<boolean> {
        try {
            const [res] = await db.query<ResultSetHeader>(
                `DELETE FROM proveedor_producto WHERE id = ?`,
                [provProdId]
            );
            return res.affectedRows > 0;
        } catch (error) {
            console.error('Error en deleteProductProvider:', error);
            return false;
        }
    }

    async getProviderProductPrice(
        productId: number,
        providerId: number
    ): Promise<{ precio_compra: number | null; descuento_empresa: number }> {
        try {
            const [[priceRows], [provRows]] = await Promise.all([
                db.query<RowDataPacket[]>(
                    `SELECT precio_compra FROM proveedor_producto WHERE proveedor_id = ? AND producto_id = ? LIMIT 1`,
                    [providerId, productId]
                ),
                db.query<RowDataPacket[]>(
                    `SELECT descuento_empresa FROM empresas WHERE id = ? LIMIT 1`,
                    [providerId]
                ),
            ]);

            return {
                precio_compra: priceRows.length ? Number(priceRows[0].precio_compra) : null,
                descuento_empresa: provRows.length ? Number(provRows[0].descuento_empresa) || 0 : 0,
            };
        } catch (error) {
            console.error('Error en getProviderProductPrice:', error);
            return { precio_compra: null, descuento_empresa: 0 };
        }
    }

    async getCategories(): Promise<ProductCategory[]> {
        try {
            const sql = `
                SELECT id, categoria, dias_mantenimiento, status, created_at, updated_at
                FROM categoria_producto
                WHERE status = ?
                ORDER BY categoria ASC
            `;
            const [rows] = await db.query<RowDataPacket[]>(sql, [RecordStatus.Active]);
            return rows.map(r => ProductMapper.toCategory(r));
        } catch (error) {
            console.error('Error en getCategories:', error);
            return [];
        }
    }

    async createCategory(categoria: string, diasMantenimiento = 0): Promise<ProductCategory | null> {
        try {
            const [result] = await db.query<ResultSetHeader>(
                `INSERT INTO categoria_producto (categoria, dias_mantenimiento, status, created_at, updated_at)
                 VALUES (?, ?, ?, NOW(), NOW())`,
                [categoria.trim(), Number(diasMantenimiento) || 0, RecordStatus.Active]
            );
            if (!result.insertId) return null;
            const [rows] = await db.query<RowDataPacket[]>(
                `SELECT * FROM categoria_producto WHERE id = ? LIMIT 1`,
                [result.insertId]
            );
            return rows.length ? ProductMapper.toCategory(rows[0]) : null;
        } catch (error) {
            console.error('Error en createCategory:', error);
            return null;
        }
    }

    async updateCategory(id: number, categoria: string, diasMantenimiento?: number): Promise<ProductCategory | null> {
        try {
            if (diasMantenimiento !== undefined) {
                const [res] = await db.query<ResultSetHeader>(
                    `UPDATE categoria_producto SET categoria = ?, dias_mantenimiento = ?, updated_at = NOW() WHERE id = ?`,
                    [categoria.trim(), Number(diasMantenimiento) || 0, id]
                );
                if (!res.affectedRows) return null;
            } else {
                const [res] = await db.query<ResultSetHeader>(
                    `UPDATE categoria_producto SET categoria = ?, updated_at = NOW() WHERE id = ?`,
                    [categoria.trim(), id]
                );
                if (!res.affectedRows) return null;
            }
            const [rows] = await db.query<RowDataPacket[]>(
                `SELECT * FROM categoria_producto WHERE id = ? LIMIT 1`,
                [id]
            );
            return rows.length ? ProductMapper.toCategory(rows[0]) : null;
        } catch (error) {
            console.error('Error en updateCategory:', error);
            return null;
        }
    }

    async deleteCategory(id: number): Promise<boolean> {
        try {
            const [res] = await db.query<ResultSetHeader>(
                `UPDATE categoria_producto SET status = ?, updated_at = NOW() WHERE id = ?`,
                [RecordStatus.Inactive, id]
            );
            return res.affectedRows > 0;
        } catch (error) {
            console.error('Error en deleteCategory:', error);
            return false;
        }
    }

    async getSubcategories(): Promise<ProductSubcategory[]> {
        try {
            const sql = `
                SELECT id, sub_categoria, status, created_at, updated_at
                FROM sub_categorias
                WHERE status = ?
                ORDER BY sub_categoria ASC
            `;
            const [rows] = await db.query<RowDataPacket[]>(sql, [RecordStatus.Active]);
            return rows.map(r => ProductMapper.toSubcategory(r));
        } catch (error) {
            console.error('Error en getSubcategories:', error);
            return [];
        }
    }

    async createSubcategory(subCategoria: string): Promise<ProductSubcategory | null> {
        try {
            const [result] = await db.query<ResultSetHeader>(
                `INSERT INTO sub_categorias (sub_categoria, status, created_at, updated_at)
                 VALUES (?, ?, NOW(), NOW())`,
                [subCategoria.trim(), RecordStatus.Active]
            );
            if (!result.insertId) return null;
            const [rows] = await db.query<RowDataPacket[]>(
                `SELECT * FROM sub_categorias WHERE id = ? LIMIT 1`,
                [result.insertId]
            );
            return rows.length ? ProductMapper.toSubcategory(rows[0]) : null;
        } catch (error) {
            console.error('Error en createSubcategory:', error);
            return null;
        }
    }

    async updateSubcategory(id: number, subCategoria: string): Promise<ProductSubcategory | null> {
        try {
            const [res] = await db.query<ResultSetHeader>(
                `UPDATE sub_categorias SET sub_categoria = ?, updated_at = NOW() WHERE id = ?`,
                [subCategoria.trim(), id]
            );
            if (!res.affectedRows) return null;
            const [rows] = await db.query<RowDataPacket[]>(
                `SELECT * FROM sub_categorias WHERE id = ? LIMIT 1`,
                [id]
            );
            return rows.length ? ProductMapper.toSubcategory(rows[0]) : null;
        } catch (error) {
            console.error('Error en updateSubcategory:', error);
            return null;
        }
    }

    async deleteSubcategory(id: number): Promise<boolean> {
        try {
            const [res] = await db.query<ResultSetHeader>(
                `UPDATE sub_categorias SET status = ?, updated_at = NOW() WHERE id = ?`,
                [RecordStatus.Inactive, id]
            );
            return res.affectedRows > 0;
        } catch (error) {
            console.error('Error en deleteSubcategory:', error);
            return false;
        }
    }

    async getProviders(tipoCap?: number, search?: string): Promise<ProviderCompany[]> {
        try {
            const whereClauses: string[] = ['e.status_empresa = ?'];
            const params: unknown[] = [RecordStatus.Active];

            if (tipoCap && Number(tipoCap) > 0) {
                whereClauses.push('e.tipo_c_a_p = ?');
                params.push(Number(tipoCap));
            } else {
                whereClauses.push('e.tipo_c_a_p IN (?)');
                params.push([...PROVIDER_COMPANY_TYPES]);
            }

            if (search && search.trim()) {
                const s = `%${search.trim()}%`;
                whereClauses.push('(e.empresa LIKE ? OR e.clave_empresa LIKE ? OR e.rfc_empresa LIKE ? OR e.num_tel_empresa LIKE ?)');
                params.push(s, s, s, s);
            }

            const sql = `
                SELECT e.*, u.name AS agente_nombre
                FROM empresas e
                LEFT JOIN users u ON u.id = e.agente_empresa_id
                WHERE ${whereClauses.join(' AND ')}
                ORDER BY e.empresa ASC
            `;

            const [rows] = await db.query<RowDataPacket[]>(sql, params);
            return rows.map(r => ProductMapper.toProviderCompany(r));
        } catch (error) {
            console.error('Error en getProviders:', error);
            return [];
        }
    }

    async createProvider(dto: ProviderCompanyDTO): Promise<ProviderCompany | null> {
        try {
            const sql = `
                INSERT INTO empresas (
                    empresa, clave_empresa, rfc_empresa, agente_empresa_id,
                    direccion_empresa, num_tel_empresa, descuento_empresa,
                    forma_pago_autorizada_empresa, tipo_empresa, tipo_c_a_p,
                    notas_empresa, status_empresa, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
            `;
            const values = [
                dto.empresa.trim(),
                dto.clave_empresa ?? null,
                dto.rfc_empresa ?? null,
                Number(dto.agente_empresa_id) || 4,
                dto.direccion_empresa ?? null,
                dto.num_tel_empresa ?? null,
                Number(dto.descuento_empresa) || 0,
                Number(dto.forma_pago_autorizada_empresa) || 1,
                Number(dto.tipo_empresa) || 0,
                Number(dto.tipo_c_a_p) || CompanyRelationType.Provider,
                dto.notas_empresa ?? null,
                RecordStatus.Active,
            ];

            const [res] = await db.query<ResultSetHeader>(sql, values);
            if (!res.insertId) return null;

            const [rows] = await db.query<RowDataPacket[]>(
                `SELECT e.*, u.name AS agente_nombre
                 FROM empresas e
                 LEFT JOIN users u ON u.id = e.agente_empresa_id
                 WHERE e.id = ? LIMIT 1`,
                [res.insertId]
            );
            return rows.length ? ProductMapper.toProviderCompany(rows[0]) : null;
        } catch (error) {
            console.error('Error en createProvider:', error);
            return null;
        }
    }

    async updateProvider(id: number, dto: ProviderCompanyDTO): Promise<ProviderCompany | null> {
        try {
            const sql = `
                UPDATE empresas SET
                    empresa = ?,
                    clave_empresa = ?,
                    rfc_empresa = ?,
                    agente_empresa_id = ?,
                    direccion_empresa = ?,
                    num_tel_empresa = ?,
                    descuento_empresa = ?,
                    forma_pago_autorizada_empresa = ?,
                    tipo_empresa = ?,
                    tipo_c_a_p = ?,
                    notas_empresa = ?,
                    updated_at = NOW()
                WHERE id = ?
            `;
            const values = [
                dto.empresa.trim(),
                dto.clave_empresa ?? null,
                dto.rfc_empresa ?? null,
                Number(dto.agente_empresa_id) || 4,
                dto.direccion_empresa ?? null,
                dto.num_tel_empresa ?? null,
                Number(dto.descuento_empresa) || 0,
                Number(dto.forma_pago_autorizada_empresa) || 1,
                Number(dto.tipo_empresa) || 0,
                Number(dto.tipo_c_a_p) || CompanyRelationType.Provider,
                dto.notas_empresa ?? null,
                id,
            ];

            const [res] = await db.query<ResultSetHeader>(sql, values);
            if (!res.affectedRows) return null;

            const [rows] = await db.query<RowDataPacket[]>(
                `SELECT e.*, u.name AS agente_nombre
                 FROM empresas e
                 LEFT JOIN users u ON u.id = e.agente_empresa_id
                 WHERE e.id = ? LIMIT 1`,
                [id]
            );
            return rows.length ? ProductMapper.toProviderCompany(rows[0]) : null;
        } catch (error) {
            console.error('Error en updateProvider:', error);
            return null;
        }
    }

    async deleteProvider(id: number): Promise<boolean> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();
            const [res] = await conn.query<ResultSetHeader>(
                `UPDATE empresas SET status_empresa = ?, updated_at = NOW() WHERE id = ?`,
                [RecordStatus.Inactive, id]
            );
            if (!res.affectedRows) {
                await conn.rollback();
                return false;
            }
            // Match legacy delete_empresa: soft-delete associated persona_fisica contacts
            await conn.query(
                `UPDATE persona_fisica SET status = ? WHERE empresa_id = ?`,
                [RecordStatus.Inactive, id]
            );
            await conn.commit();
            return true;
        } catch (error) {
            await conn.rollback();
            console.error('Error en deleteProvider:', error);
            return false;
        } finally {
            conn.release();
        }
    }

    async getSolvers(): Promise<SolverOption[]> {
        try {
            const [rows] = await db.query<RowDataPacket[]>(
                `SELECT id, name FROM users WHERE tipo_usuario != 4 AND status = ? ORDER BY name ASC`,
                [RecordStatus.Active]
            );
            return rows.map(r => ({ id: Number(r.id), name: String(r.name) }));
        } catch (error) {
            console.error('Error en getSolvers:', error);
            return [];
        }
    }

    async checkStockAvailability(
        productIds: number[],
        startDate: string,
        endDate: string,
        eventId?: number
    ): Promise<Record<number, { stock: number; used: number; available: number }>> {
        if (!productIds || productIds.length === 0) {
            return {};
        }

        try {
            const [productRows] = await db.query<RowDataPacket[]>(
                `SELECT id, stock FROM producto WHERE id IN (?)`,
                [productIds]
            );

            const result: Record<number, { stock: number; used: number; available: number }> = {};
            for (const p of productRows) {
                const stock = Number(p.stock) || 0;
                result[p.id] = { stock, used: 0, available: stock };
            }

            let usedSql = `
                SELECT de.producto_id, SUM(de.cantidad) AS used_quantity
                FROM detalle_evento de
                JOIN evento e ON e.id = de.evento_id
                WHERE de.producto_id IN (?)
                  AND e.estatus IN (?)
                  AND e.fecha_entrega <= ?
                  AND e.fecha_recoleccion >= ?
            `;
            const params: unknown[] = [productIds, ACTIVE_RESERVED_EVENT_STATUSES, endDate, startDate];

            if (eventId && Number(eventId) > 0) {
                usedSql += ` AND e.id != ?`;
                params.push(Number(eventId));
            }

            usedSql += ` GROUP BY de.producto_id`;

            const [usedRows] = await db.query<RowDataPacket[]>(usedSql, params);

            for (const u of usedRows) {
                const pId = Number(u.producto_id);
                if (result[pId]) {
                    const used = Number(u.used_quantity) || 0;
                    result[pId].used = used;
                    result[pId].available = result[pId].stock - used;
                }
            }

            return result;
        } catch (error) {
            console.error('Error en checkStockAvailability:', error);
            return {};
        }
    }
}
