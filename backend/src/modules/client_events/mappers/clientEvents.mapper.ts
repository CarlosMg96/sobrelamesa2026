import { RowDataPacket } from "mysql2";
import {
    ClientEntityInfo,
    ClientEventItem,
    ClientEventsSummary,
    ClientSearchItem,
    CompanySearchItem,
} from "../interfaces/clientEvents.interface";

const STATUS_LABELS: Record<number, string> = {
    0: "Cancelado",
    1: "Cotizado",
    2: "Autorizado",
    3: "Confirmado",
    5: "Firmado",
    6: "Finalizado",
};

function round2(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

export class ClientEventsMapper {
    static getStatusLabel(estatus: number): string {
        return STATUS_LABELS[Number(estatus)] ?? "Otro";
    }

    static toCompanySearchItem(row: RowDataPacket): CompanySearchItem {
        return {
            id: Number(row.id),
            empresa: row.empresa ? String(row.empresa) : "",
            rfc_empresa: row.rfc_empresa ? String(row.rfc_empresa) : null,
            num_tel_empresa: row.num_tel_empresa ? String(row.num_tel_empresa) : null,
        };
    }

    static toClientSearchItem(row: RowDataPacket): ClientSearchItem {
        return {
            id: Number(row.id),
            full_name: row.full_name ? String(row.full_name) : "",
            email: row.email ? String(row.email) : null,
            num_tel: row.num_tel ? String(row.num_tel) : null,
            empresa_id: row.empresa_id != null ? Number(row.empresa_id) : null,
            empresa: row.empresa ? String(row.empresa) : null,
        };
    }

    static toClientEntityInfo(row: RowDataPacket): ClientEntityInfo {
        return {
            id: Number(row.id),
            tipo: "cliente",
            nombre: row.full_name ? String(row.full_name) : "",
            empresa: row.empresa ? String(row.empresa) : null,
            email: row.email ? String(row.email) : null,
            num_tel: row.num_tel ? String(row.num_tel) : null,
            rfc: row.rfc ? String(row.rfc) : null,
        };
    }

    static toCompanyEntityInfo(row: RowDataPacket): ClientEntityInfo {
        return {
            id: Number(row.id),
            tipo: "empresa",
            nombre: row.empresa ? String(row.empresa) : "",
            empresa: row.empresa ? String(row.empresa) : null,
            email: null,
            num_tel: row.num_tel_empresa ? String(row.num_tel_empresa) : null,
            rfc: row.rfc_empresa ? String(row.rfc_empresa) : null,
        };
    }

    static toEventItem(
        row: RowDataPacket,
        rawTotalConIva: number,
        rawPerdidas: number
    ): ClientEventItem {
        const id = Number(row.id);
        const estatus = Number(row.estatus ?? 0);
        const statusRecibido = Number(row.status_recibido ?? 0);
        const descuentoPct = Number(row.descuento ?? 0);

        // Replica exactamente EventoController::total_quote() + EventosClienteController::eventos():
        // En total_quote el "subtotal" ya incluye IVA (precios IVA incluido).
        const totalConIva = Number(rawTotalConIva || 0);
        const precioSinIva = totalConIva / 1.16;
        const iva = precioSinIva * 0.16;
        const subtotalSinIva = totalConIva - iva;
        const descuentoMonto = descuentoPct !== 0 ? totalConIva * (descuentoPct / 100) : 0;
        const totalCotizacion = totalConIva - descuentoMonto;
        const perdidas = statusRecibido === 1 ? Number(rawPerdidas || 0) : 0;

        return {
            id,
            no_cotizacion: `00${id}`,
            fecha_evento: row.fecha_evento ? String(row.fecha_evento) : "",
            fecha_cotizacion: row.fecha_cotizacion ? String(row.fecha_cotizacion) : "",
            estatus,
            estatus_label: ClientEventsMapper.getStatusLabel(estatus),
            status_recibido: statusRecibido,
            descuento: descuentoPct,
            full_name: row.full_name ? String(row.full_name) : "",
            email: row.email ? String(row.email) : null,
            num_tel: row.num_tel ? String(row.num_tel) : null,
            empresa: row.empresa ? String(row.empresa) : null,
            agente: row.agente ? String(row.agente) : null,
            tipo_evento: row.tipo_evento ? String(row.tipo_evento) : null,
            subtotal_sin_iva: round2(subtotalSinIva),
            iva: round2(iva),
            total_con_iva: round2(totalConIva),
            descuento_monto: round2(descuentoMonto),
            total_cotizacion: round2(totalCotizacion),
            perdidas: round2(perdidas),
        };
    }

    static buildSummary(eventos: ClientEventItem[]): ClientEventsSummary {
        let subtotalSinIva = 0;
        let iva = 0;
        let totalConIva = 0;
        let descuentoMonto = 0;
        let totalCotizacion = 0;
        let perdidas = 0;
        let eventosConPerdidas = 0;
        const byStatus: Record<string, number> = {};

        for (const ev of eventos) {
            subtotalSinIva += ev.subtotal_sin_iva;
            iva += ev.iva;
            totalConIva += ev.total_con_iva;
            descuentoMonto += ev.descuento_monto;
            totalCotizacion += ev.total_cotizacion;
            perdidas += ev.perdidas;
            if (ev.perdidas > 0) {
                eventosConPerdidas += 1;
            }
            byStatus[ev.estatus_label] = (byStatus[ev.estatus_label] || 0) + 1;
        }

        return {
            total_eventos: eventos.length,
            subtotal_sin_iva: round2(subtotalSinIva),
            iva: round2(iva),
            total_con_iva: round2(totalConIva),
            descuento_monto: round2(descuentoMonto),
            total_cotizacion: round2(totalCotizacion),
            perdidas: round2(perdidas),
            eventos_con_perdidas: eventosConPerdidas,
            by_status: byStatus,
        };
    }
}
