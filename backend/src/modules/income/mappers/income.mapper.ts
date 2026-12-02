import fs from "fs";
import path from "path";
import { IncomeStatus, IncomeType } from "../../../constants/status_events";
import { IncomeHistoryItem, IncomeItem } from "../interfaces/income.interface";

export const INCOME_COMPROBANTES_DIR = path.resolve(process.cwd(), "uploads", "comprobantes");

export const FORMA_PAGO_LABELS: Readonly<Record<number, string>> = {
    0: "Sin especificar",
    1: "Efectivo",
    2: "Transferencia",
    3: "Crédito",
};

export const getFormaPagoLabel = (formaPago: number): string => {
    return FORMA_PAGO_LABELS[formaPago] ?? "Sin especificar";
};

export const getIncomeStatusLabel = (status: number): string => {
    switch (status) {
        case IncomeStatus.Autorizado:
            return "Aprobado";
        case IncomeStatus.NoAutorizado:
            return "Rechazado";
        case IncomeStatus.Ingresado:
            return "Ingresado";
        case IncomeStatus.StandBy:
        default:
            return "En espera";
    }
};

export const hasLocalEvidenceFile = (filename: string): boolean => {
    const clean = filename ? filename.trim() : "";
    if (!clean || clean === "default_vacio-min.png") return false;
    const safeName = path.basename(clean);
    if (safeName !== clean) return false;
    try {
        return fs.existsSync(path.join(INCOME_COMPROBANTES_DIR, safeName));
    } catch {
        return false;
    }
};

const toNumber = (val: unknown, fallback = 0): number => {
    if (val === null || val === undefined || val === "") return fallback;
    const num = Number(val);
    return Number.isFinite(num) ? num : fallback;
};

export class IncomeMapper {
    static toDomain(row: any): IncomeItem {
        const importe = toNumber(row.importe, 0);
        const importeRealRaw =
            row.importe_real !== null && row.importe_real !== undefined && row.importe_real !== ""
                ? toNumber(row.importe_real, importe)
                : importe;
        const formaPago = toNumber(row.forma_pago, 0);
        const status = toNumber(row.status, IncomeStatus.StandBy);
        const comprobante = row.comprobante ? String(row.comprobante).trim() : "";

        return {
            id: Number(row.id),
            evento_id: Number(row.evento_id),
            importe_real: importeRealRaw,
            importe,
            fecha: row.fecha ? String(row.fecha) : "",
            fecha_devolucion: row.fecha_devolucion ? String(row.fecha_devolucion) : null,
            forma_pago: formaPago,
            forma_pago_label: getFormaPagoLabel(formaPago),
            comprobante,
            comprobante_local: hasLocalEvidenceFile(comprobante),
            concepto: row.concepto ? String(row.concepto) : "",
            num_factura: row.num_factura !== null && row.num_factura !== undefined ? String(row.num_factura) : "0",
            tipo_ingreso: (row.tipo_ingreso as IncomeType) || IncomeType.Abono,
            status,
            status_label: getIncomeStatusLabel(status),
            created_at: row.created_at ?? null,
            updated_at: row.updated_at ?? null,
            cliente: row.cliente ? String(row.cliente) : null,
            num_tel: row.num_tel ? String(row.num_tel) : null,
            email: row.email ? String(row.email) : null,
            empresa: row.empresa ? String(row.empresa) : null,
            agente: row.agente ? String(row.agente) : null,
            evento: row.evento ? String(row.evento) : null,
            ultima_accion: row.ultima_accion ? String(row.ultima_accion) : null,
            fecha_ultima_accion: row.fecha_ultima_accion ?? null,
            usuario_ultima_accion: row.usuario_ultima_accion ? String(row.usuario_ultima_accion) : null,
        };
    }

    static toHistoryDomain(row: any): IncomeHistoryItem {
        return {
            id: Number(row.id),
            ingreso_evento_id: Number(row.ingreso_evento_id),
            usuario_id: Number(row.usuario_id) || 0,
            usuario_name: row.usuario_name ? String(row.usuario_name) : null,
            accion: row.accion ? String(row.accion) : "",
            status: Number(row.status) || 0,
            created_at: row.created_at ?? null,
        };
    }
}
