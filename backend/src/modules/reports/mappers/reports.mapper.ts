import { PAYMENT_TYPES_CATALOG } from "../../../constants/payment_types";
import {
    LoginAttemptRow,
    LossNoteEventRow,
    ProductLossRow,
    SalesBySolverRow,
    SolverEventDetailRow,
    TopClientRow,
    TopProductRow,
} from "../interfaces/reports.interface";

const toNumber = (value: unknown, fallback = 0): number => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

const cleanString = (value: unknown, fallback = ""): string => {
    if (value === null || value === undefined) return fallback;
    return String(value).trim();
};

export const INCOME_FORMA_PAGO_LABELS: Readonly<Record<number, string>> = {
    0: "Sin especificar",
    1: "Efectivo",
    2: "Transferencia",
    3: "Crédito",
};

export const EVENT_TIPO_PAGO_LABELS: Readonly<Record<number, string>> =
    PAYMENT_TYPES_CATALOG.reduce<Record<number, string>>((acc, item) => {
        acc[item.id] = item.name;
        return acc;
    }, { 0: "Sin especificar" });

export const getIncomeFormaPagoLabel = (formaPago: number): string =>
    INCOME_FORMA_PAGO_LABELS[formaPago] ?? `Método #${formaPago}`;

export const getEventTipoPagoLabel = (tipoPago: number): string =>
    EVENT_TIPO_PAGO_LABELS[tipoPago] ?? `Tipo #${tipoPago}`;

export class ReportsMapper {
    static toSalesBySolverRow(row: any): SalesBySolverRow {
        const total = toNumber(row.total_eventos);
        const confirmados = toNumber(row.confirmados);
        const finalizados = toNumber(row.finalizados);
        const converted = confirmados + finalizados;

        return {
            agente_id: toNumber(row.agente_id),
            agente_nombre: cleanString(row.agente_nombre) || `Agente #${toNumber(row.agente_id)}`,
            total_eventos: total,
            cotizados: toNumber(row.cotizados),
            confirmados,
            finalizados,
            cancelados: toNumber(row.cancelados),
            pagados: toNumber(row.pagados),
            tasa_conversion: total > 0 ? round2((converted / total) * 100) : 0,
            monto_confirmado: round2(toNumber(row.monto_confirmado)),
            monto_cotizado: round2(toNumber(row.monto_cotizado)),
            total_piezas: toNumber(row.total_piezas),
        };
    }

    static toSolverEventDetailRow(row: any): SolverEventDetailRow {
        return {
            evento_id: toNumber(row.evento_id),
            cliente_nombre: cleanString(row.cliente_nombre) || "Sin cliente",
            empresa: cleanString(row.empresa),
            estatus: toNumber(row.estatus),
            status_pago: toNumber(row.status_pago),
            fecha_evento: cleanString(row.fecha_evento),
            fecha_entrega: cleanString(row.fecha_entrega),
            fecha_recoleccion: cleanString(row.fecha_recoleccion),
            fecha_cotizacion: cleanString(row.fecha_cotizacion),
            tipo_venta: toNumber(row.tipo_venta, 1),
            monto_total: round2(toNumber(row.monto_total)),
        };
    }

    static toTopProductRow(row: any): TopProductRow {
        const piezas = toNumber(row.total_piezas);
        const monto = round2(toNumber(row.monto_total));
        return {
            producto_id: toNumber(row.producto_id),
            clave: cleanString(row.clave),
            producto: cleanString(row.producto) || `Producto #${toNumber(row.producto_id)}`,
            categoria_id: toNumber(row.categoria_id),
            categoria: cleanString(row.categoria) || "Sin categoría",
            total_piezas: piezas,
            total_eventos: toNumber(row.total_eventos),
            monto_total: monto,
            precio_promedio: piezas > 0 ? round2(monto / piezas) : 0,
            stock_actual: toNumber(row.stock_actual),
        };
    }

    static toTopClientRow(row: any): TopClientRow {
        const eventos = toNumber(row.conteo_eventos);
        const recaudado = round2(toNumber(row.total_recaudado));
        return {
            cliente_id: toNumber(row.cliente_id),
            nombre: cleanString(row.nombre) || `Cliente #${toNumber(row.cliente_id)}`,
            empresa: cleanString(row.empresa),
            email: cleanString(row.email),
            telefono: cleanString(row.telefono),
            agente_nombre: cleanString(row.agente_nombre),
            conteo_eventos: eventos,
            total_recaudado: recaudado,
            ticket_promedio: eventos > 0 ? round2(recaudado / eventos) : 0,
            ultimo_evento: cleanString(row.ultimo_evento),
        };
    }

    static toProductLossRow(row: any): ProductLossRow {
        return {
            producto_id: toNumber(row.producto_id),
            clave: cleanString(row.clave),
            producto: cleanString(row.producto) || `Producto #${toNumber(row.producto_id)}`,
            categoria: cleanString(row.categoria) || "Sin categoría",
            piezas_rentadas: toNumber(row.piezas_rentadas),
            piezas_recibidas: toNumber(row.piezas_recibidas),
            total_perdido: toNumber(row.total_perdido),
            eventos_afectados: toNumber(row.eventos_afectados),
            monto_perdido: round2(toNumber(row.monto_perdido)),
        };
    }

    static toLossNoteEventRow(row: any): LossNoteEventRow {
        return {
            evento_id: toNumber(row.evento_id),
            estatus: toNumber(row.estatus),
            status_recibido: toNumber(row.status_recibido),
            fecha_evento: cleanString(row.fecha_evento),
            fecha_entrega: cleanString(row.fecha_entrega),
            fecha_recoleccion: cleanString(row.fecha_recoleccion),
            tipo_venta: toNumber(row.tipo_venta, 1),
            cliente: cleanString(row.cliente) || "Sin cliente",
            empresa: cleanString(row.empresa),
            agente: cleanString(row.agente) || "Sin asignar",
            tipo_evento: cleanString(row.tipo_evento) || "Evento",
            piezas_perdidas: toNumber(row.piezas_perdidas),
            monto_perdido: round2(toNumber(row.monto_perdido)),
        };
    }

    static toLoginAttemptRow(row: any): LoginAttemptRow {
        return {
            id: toNumber(row.id),
            user_id: row.user_id !== null && row.user_id !== undefined ? toNumber(row.user_id) : null,
            usuario_nombre: row.usuario_nombre ? cleanString(row.usuario_nombre) : null,
            email: cleanString(row.email),
            ip_address: cleanString(row.ip_address),
            user_agent: cleanString(row.user_agent),
            status: row.status === "success" ? "success" : "failed",
            created_at: cleanString(row.created_at),
        };
    }
}
