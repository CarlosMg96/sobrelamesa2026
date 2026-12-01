import { RowDataPacket } from "mysql2";
import {
    InventoryAllItem,
    InventoryCategory,
    InventoryDayEventHeader,
    InventoryDayEventItem,
    InventoryRangeItem,
    LossNoteProductItem,
    ProductEventUsage,
} from "../interfaces/inventory.interface";

export class InventoryMapper {
    static toRangeItem(row: RowDataPacket): InventoryRangeItem {
        const totalP = Number(row.totalP) || 0;
        const cantidadProductos =
            row.cantidad_productos !== null && row.cantidad_productos !== undefined
                ? Number(row.cantidad_productos)
                : null;
        const cantidadMovimiento = Number(row.cantidad_movimiento) || 0;
        const stockInicial = cantidadProductos !== null ? cantidadProductos : totalP;

        return {
            producto_ids: Number(row.producto_ids),
            producto: row.producto || "",
            clave: row.clave || "",
            imagen: row.imagen || "default.png",
            totalP,
            cantidad_recibida_total: Number(row.cantidad_recibida_total) || 0,
            cantidad_productos: cantidadProductos,
            cantidad_movimiento: cantidadMovimiento,
            stock_inicial: stockInicial,
            stock_disponible: totalP - cantidadMovimiento,
        };
    }

    static toAllItem(row: RowDataPacket): InventoryAllItem {
        const stock = Number(row.stock) || 0;
        const ocupado = Number(row.ocupado) || 0;

        return {
            id: Number(row.id),
            clave: row.clave || "",
            producto: row.producto || "",
            imagen: row.imagen || "default.png",
            stock,
            extras: {
                ocupado,
                total: stock - ocupado,
            },
        };
    }

    static toProductEventUsage(row: RowDataPacket): ProductEventUsage {
        const cantidad = Number(row.cantidad) || 0;
        const cantidadRecibida = Number(row.cantidad_recibida) || 0;
        const statusRecibido = Number(row.status_recibido) || 0;
        const perdida =
            statusRecibido > 0 && cantidadRecibida < cantidad
                ? cantidad - cantidadRecibida
                : 0;

        return {
            id_evento: Number(row.id_evento),
            cliente_id: Number(row.cliente_id) || 0,
            full_name: row.full_name || "Sin cliente",
            empresa: row.empresa || "",
            estatus: Number(row.estatus) || 0,
            status_recibido: statusRecibido,
            cantidad,
            cantidad_recibida: cantidadRecibida,
            producto_id: Number(row.producto_id),
            fecha_entrega: row.fecha_entrega ? String(row.fecha_entrega) : "",
            fecha_recoleccion: row.fecha_recoleccion ? String(row.fecha_recoleccion) : "",
            perdida,
        };
    }

    static toLossNoteProductItem(row: RowDataPacket): LossNoteProductItem {
        const cantidad = Number(row.cantidad) || 0;
        const cantidadRecibida = Number(row.cantidad_recibida) || 0;

        return {
            id: Number(row.id),
            evento_id: Number(row.evento_id),
            producto_id: Number(row.producto_id),
            cantidad,
            cantidad_recibida: cantidadRecibida,
            descuento: row.descuento !== null && row.descuento !== undefined ? Number(row.descuento) : null,
            dias: row.dias !== null && row.dias !== undefined ? Number(row.dias) : null,
            agregado_en: row.agregado_en ? String(row.agregado_en) : "",
            precio_producto: Number(row.precio_producto) || 0,
            precio_reposicion: Number(row.precio_reposicion) || 0,
            producto: row.producto || "",
            imagen: row.imagen || "default.png",
            clave: row.clave || "",
            precio_renta: Number(row.precio_renta) || 0,
            perdida: Math.max(0, cantidad - cantidadRecibida),
        };
    }

    static toCategory(row: RowDataPacket): InventoryCategory {
        return {
            id: Number(row.id),
            categoria: row.categoria || "",
        };
    }

    static toDayEventHeader(row: RowDataPacket): InventoryDayEventHeader {
        return {
            id: Number(row.id),
            estatus: Number(row.estatus) || 0,
            fecha_entrega: row.fecha_entrega ? String(row.fecha_entrega) : "",
            fecha_recoleccion: row.fecha_recoleccion ? String(row.fecha_recoleccion) : "",
            cliente: row.cliente || "Sin cliente",
            tipo_evento: row.tipo_evento || null,
            agente: row.agente || null,
        };
    }

    static toDayEventItem(row: RowDataPacket): InventoryDayEventItem {
        return {
            producto_id: Number(row.producto_id),
            clave: row.clave || "",
            nombre: row.nombre || "",
            categoria: row.categoria || null,
            cantidad: Number(row.cantidad) || 0,
            precio_producto: Number(row.precio_producto) || 0,
        };
    }
}
