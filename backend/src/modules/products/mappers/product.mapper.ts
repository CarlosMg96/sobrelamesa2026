import { RowDataPacket } from 'mysql2';
import {
    Product,
    ProductCategory,
    ProductHistoryEntry,
    ProductLogEntry,
    ProductProviderLink,
    ProductSubcategory,
    ProviderCompany,
} from '../interfaces/products';

export class ProductMapper {
    static toDomain(row: RowDataPacket): Product {
        const stock = Number(row.stock) || 0;
        const reparacion = Number(row.reparacion) || 0;
        const cantApartado = row.cant_apartado !== undefined ? Number(row.cant_apartado) || 0 : undefined;
        const cantFueraBodega = row.cant_fuera_bodega !== undefined ? Number(row.cant_fuera_bodega) || 0 : undefined;
        const disponible =
            cantApartado !== undefined && cantFueraBodega !== undefined
                ? stock - (cantApartado + cantFueraBodega + reparacion)
                : stock;

        return {
            id: Number(row.id),
            clave: row.clave ?? null,
            producto: row.producto ?? null,
            stock,
            medidas: row.medidas ?? null,
            categoria_producto_id: Number(row.categoria_producto_id) || 0,
            subcategoria_id: Number(row.subcategoria_id) || 0,
            precio_renta: Number(row.precio_renta) || 0,
            reparacion,
            imagen: row.imagen ?? null,
            precio_reposicion: Number(row.precio_reposicion) || 0,
            dias_mantenimiento: Number(row.dias_mantenimiento) || 0,
            costo: Number(row.costo) || 0,
            deposito_garantia: Number(row.deposito_garantia) || 0,
            costo_sin_iva: Number(row.costo_sin_iva) || 0,
            status: row.status !== undefined ? Number(row.status) : undefined,
            categoria: row.categoria ?? undefined,
            sub_categoria: row.sub_categoria ?? undefined,
            cant_apartado: cantApartado,
            cant_fuera_bodega: cantFueraBodega,
            disponible,
            proveedor: row.proveedor ?? undefined,
            created_at: row.created_at,
            updated_at: row.updated_at,
        };
    }

    static toCategory(row: RowDataPacket): ProductCategory {
        return {
            id: Number(row.id),
            categoria: row.categoria,
            dias_mantenimiento: row.dias_mantenimiento !== undefined ? Number(row.dias_mantenimiento) : 0,
            status: row.status !== undefined ? Number(row.status) : 1,
            created_at: row.created_at,
            updated_at: row.updated_at,
        };
    }

    static toSubcategory(row: RowDataPacket): ProductSubcategory {
        return {
            id: Number(row.id),
            sub_categoria: row.sub_categoria,
            status: row.status !== undefined ? Number(row.status) : 1,
            created_at: row.created_at,
            updated_at: row.updated_at,
        };
    }

    static toProviderCompany(row: RowDataPacket): ProviderCompany {
        return {
            id: Number(row.id),
            empresa: row.empresa,
            clave_empresa: row.clave_empresa ?? null,
            rfc_empresa: row.rfc_empresa ?? null,
            agente_empresa_id: Number(row.agente_empresa_id) || 4,
            agente_nombre: row.agente_nombre ?? null,
            direccion_empresa: row.direccion_empresa ?? null,
            num_tel_empresa: row.num_tel_empresa ?? null,
            descuento_empresa: Number(row.descuento_empresa) || 0,
            forma_pago_autorizada_empresa: Number(row.forma_pago_autorizada_empresa) || 1,
            constancia_fiscal_empresa: row.constancia_fiscal_empresa ?? null,
            tipo_empresa: Number(row.tipo_empresa) || 0,
            tipo_c_a_p: Number(row.tipo_c_a_p) || 1,
            notas_empresa: row.notas_empresa ?? null,
            status_empresa: row.status_empresa !== undefined ? Number(row.status_empresa) : 1,
            created_at: row.created_at,
            updated_at: row.updated_at,
        };
    }

    static toProductProviderLink(row: RowDataPacket): ProductProviderLink {
        return {
            prov_pro_id: row.prov_pro_id !== undefined ? Number(row.prov_pro_id) : undefined,
            proveedor_id: Number(row.proveedor_id),
            producto_id: row.producto_id !== undefined ? Number(row.producto_id) : undefined,
            precio_compra: Number(row.precio_compra) || 0,
            empresa: row.empresa ?? undefined,
            num_tel_empresa: row.num_tel_empresa ?? null,
            descuento_empresa: row.descuento_empresa !== undefined ? Number(row.descuento_empresa) || 0 : 0,
        };
    }

    static toHistoryEntry(row: RowDataPacket): ProductHistoryEntry {
        return {
            id: Number(row.id),
            producto_id: Number(row.producto_id),
            cantidad_productos: Number(row.cantidad_productos) || 0,
            created_for: row.created_for !== null && row.created_for !== undefined ? Number(row.created_for) : null,
            created_for_name: row.created_for_name ?? null,
            tipo_nota: Number(row.tipo_nota) || 0,
            evento_id: Number(row.evento_id) || 0,
            comentario_historial: row.comentario_historial ?? null,
            stock_acumulado: Number(row.stock_acumulado) || 0,
            created_at: row.created_at,
            updated_at: row.updated_at,
        };
    }

    static toLogEntry(row: RowDataPacket): ProductLogEntry {
        return {
            id: Number(row.id),
            producto_id: Number(row.producto_id),
            accion: row.accion ?? '',
            nueva_dato: row.nueva_dato ?? null,
            viejo_dato: row.viejo_dato ?? null,
            creado_por: row.creado_por ?? null,
            fecha_registro: row.fecha_registro,
        };
    }
}
