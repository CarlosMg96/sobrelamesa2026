import { StatusEntrega, StatusRecibido } from "../../../constants/status_events";
import {
    InternalCommentItem,
    InternalCommentRow,
    WarehouseColumn,
    WarehouseDetailProduct,
    WarehouseDetailProductRow,
    WarehouseEventItem,
    WarehouseEventRow,
} from "../interfaces/warehouse.interface";

export const WAREHOUSE_COLUMNS: readonly WarehouseColumn[] = [
    "confirmado",
    "preparacion",
    "listos",
    "transito",
    "con_nota",
    "recibido",
];

export const WAREHOUSE_COLUMN_LABELS: Record<WarehouseColumn, string> = {
    confirmado: "Confirmados",
    preparacion: "En Preparación",
    listos: "Listos para Entrega",
    transito: "En Tránsito",
    con_nota: "Con Nota",
    recibido: "Recibido",
};

export function isValidWarehouseColumn(value: string): value is WarehouseColumn {
    return (WAREHOUSE_COLUMNS as readonly string[]).includes(value);
}

/**
 * Mirrors legacy `getEventStatusInfo(event)` from `almacen/index_prueba.blade.php`.
 */
export function resolveWarehouseColumn(event: {
    status_recibido: number;
    status_entrega: number;
    estatus: number;
}): { column: WarehouseColumn; label: string } {
    const statusRecibido = Number(event.status_recibido ?? 0);
    const statusEntrega = Number(event.status_entrega ?? 1);

    if (statusRecibido === StatusRecibido.Finalizado) {
        return { column: "recibido", label: WAREHOUSE_COLUMN_LABELS.recibido };
    }
    if (statusRecibido === StatusRecibido.NotaPerdida) {
        return { column: "con_nota", label: WAREHOUSE_COLUMN_LABELS.con_nota };
    }
    if (statusEntrega === StatusEntrega.EnTransito) {
        return { column: "transito", label: WAREHOUSE_COLUMN_LABELS.transito };
    }
    if (statusEntrega === StatusEntrega.ListoParaEntrega) {
        return { column: "listos", label: WAREHOUSE_COLUMN_LABELS.listos };
    }
    if (statusEntrega === StatusEntrega.EnPreparacion) {
        return { column: "preparacion", label: WAREHOUSE_COLUMN_LABELS.preparacion };
    }
    return { column: "confirmado", label: WAREHOUSE_COLUMN_LABELS.confirmado };
}

export function formatFolio(id: number): string {
    return String(id).padStart(5, "0");
}

export function mapWarehouseEventRow(row: WarehouseEventRow): WarehouseEventItem {
    const { column, label } = resolveWarehouseColumn(row);
    const cliente = row.cliente ? String(row.cliente).trim() : "";
    const empresa = row.empresa ? String(row.empresa).trim() : "";

    return {
        id: Number(row.id),
        folio: formatFolio(Number(row.id)),
        clienteId: Number(row.cliente_id),
        cliente: cliente || "Sin cliente",
        empresa,
        numTel: row.num_tel ? String(row.num_tel) : "",
        email: row.email ? String(row.email) : "",
        agenteId: Number(row.agente_id),
        agente: row.agente ? String(row.agente) : "Sin agente",
        tipoEvento: Number(row.tipo_evento),
        evento: row.evento ? String(row.evento) : "Evento",
        noPersonas: row.no_personas !== null && row.no_personas !== undefined ? Number(row.no_personas) : null,
        fechaEvento: row.fecha_evento || "",
        horaEvento: row.hora_evento || "",
        fechaEntrega: row.fecha_entrega || "",
        horaEntrega: row.hora_entrega || "",
        horaEntregaFin: row.hora_entrega_fin || null,
        tipoHorarioEntrega: row.tipo_horario_entrega || "ESPECIFICO",
        fechaRecoleccion: row.fecha_recoleccion || "",
        horaRecoleccion: row.hora_recoleccion || "",
        horaRecoleccionFin: row.hora_recoleccion_fin || null,
        tipoHorarioRecoleccion: row.tipo_horario_recoleccion || "ESPECIFICO",
        domicilioEntrega: row.domicilio_entrega || "",
        domicilioRecoleccion: row.domicilio_recoleccion || row.domicilio_entrega || "",
        estatus: Number(row.estatus ?? 0),
        statusEntrega: Number(row.status_entrega ?? 1),
        statusRecibido: Number(row.status_recibido ?? 0),
        statusDeposito: Number(row.status_deposito ?? 0),
        statusPago: Number(row.status_pago ?? 0),
        firmaRemision: row.firma_remision || null,
        firmaLogistica: row.firma_logistica || null,
        statusFirmas: row.status_firmas || null,
        ultimoComentario: row.comentario ? String(row.comentario) : "",
        column,
        columnLabel: label,
        totalItems: Number(row.total_items ?? 0),
        totalCantidad: Number(row.total_cantidad ?? 0),
        totalRecibida: Number(row.total_recibida ?? 0),
    };
}

export function mapWarehouseDetailProduct(row: WarehouseDetailProductRow): WarehouseDetailProduct {
    const cantidad = Number(row.cantidad ?? 0);
    const cantidadRecibida = Number(row.cantidad_recibida ?? 0);
    const faltante = Math.max(0, cantidad - cantidadRecibida);

    return {
        detalleId: Number(row.detalle_id),
        eventoId: Number(row.evento_id),
        productoId: Number(row.producto_id),
        clave: row.clave ? String(row.clave) : "",
        producto: row.producto ? String(row.producto) : "Producto sin nombre",
        imagen: row.imagen && row.imagen !== "N/A" ? String(row.imagen) : "default.png",
        stock: Number(row.stock ?? 0),
        cantidad,
        cantidadRecibida,
        faltante,
        rowPosition: Number(row.row_position ?? 0),
        descuento: Number(row.descuento ?? 0),
        notaDescuento: Number(row.nota_descuento ?? 0),
        dias: Number(row.dias ?? 1),
        precioProducto: Number(row.precio_producto ?? 0),
        precioReposicion: Number(row.precio_reposicion ?? 0),
        agregadoEn: row.agregado_en ? String(row.agregado_en) : "c",
        agregadoPor: row.agregado_por ? String(row.agregado_por) : "",
    };
}

export function mapInternalComment(row: InternalCommentRow): InternalCommentItem {
    return {
        id: Number(row.id),
        eventoId: Number(row.evento_id),
        userId: Number(row.user_id),
        userName: row.user_name ? String(row.user_name) : "",
        comentario: row.comentario ? String(row.comentario) : "",
        createdAt: row.created_at ? String(row.created_at) : "",
        updatedAt: row.updated_at ? String(row.updated_at) : "",
    };
}
