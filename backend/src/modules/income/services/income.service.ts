import { IncomeStatus, IncomeType } from "../../../constants/status_events";
import {
    CreateIncomeDTO,
    IncomeActionResult,
    IncomeDetailResponse,
    IncomeListFilters,
    IncomeListResponse,
    UpdateIncomeDTO,
} from "../interfaces/income.interface";
import { IncomeRepository } from "../repository/income.repository";

const VALID_INCOME_TYPES = new Set<string>(Object.values(IncomeType));
const VALID_INCOME_STATUSES = new Set<number>([
    IncomeStatus.NoAutorizado,
    IncomeStatus.StandBy,
    IncomeStatus.Autorizado,
    IncomeStatus.Ingresado,
]);

const escapeCsv = (val: unknown): string => {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
};

export class IncomeService {
    constructor(private readonly repository: IncomeRepository) {}

    async list(filters: IncomeListFilters): Promise<IncomeListResponse> {
        return this.repository.list(filters);
    }

    async exportCsv(filters: IncomeListFilters): Promise<string> {
        const items = await this.repository.listForExport(filters);

        const headers = [
            "Folio",
            "Evento",
            "Estatus",
            "Fecha Pago",
            "Tipo Ingreso",
            "Importe Real",
            "Saldo Ocupado",
            "Método de Pago",
            "No. Factura",
            "Concepto",
            "Cliente",
            "Empresa",
            "Table Solver",
            "Última Acción",
            "Usuario Última Acción",
            "Fecha Creación",
        ];

        const lines: string[] = [headers.map(escapeCsv).join(",")];

        for (const item of items) {
            lines.push(
                [
                    `00${item.id}`,
                    `#00${item.evento_id}`,
                    item.status_label,
                    item.fecha,
                    item.tipo_ingreso,
                    item.importe_real.toFixed(2),
                    item.importe.toFixed(2),
                    item.forma_pago_label,
                    item.num_factura,
                    item.concepto,
                    item.cliente || "",
                    item.empresa || "",
                    item.agente || "",
                    item.ultima_accion || "",
                    item.usuario_ultima_accion || "",
                    item.created_at ? new Date(item.created_at).toISOString() : "",
                ]
                    .map(escapeCsv)
                    .join(",")
            );
        }

        // UTF-8 BOM para compatibilidad con Excel en español
        return `\uFEFF${lines.join("\r\n")}`;
    }

    async getById(id: number): Promise<IncomeDetailResponse | null> {
        return this.repository.getById(id);
    }

    async create(dto: CreateIncomeDTO, userId: number): Promise<IncomeActionResult> {
        if (!dto.evento_id || !Number.isInteger(dto.evento_id) || dto.evento_id <= 0) {
            return { ok: false, message: "El ID del evento es requerido y debe ser válido" };
        }
        if (dto.importe === undefined || !Number.isFinite(dto.importe) || dto.importe <= 0) {
            return { ok: false, message: "El importe debe ser un número mayor a 0" };
        }
        if (!VALID_INCOME_TYPES.has(dto.tipo_ingreso)) {
            return { ok: false, message: "Tipo de ingreso inválido" };
        }
        return this.repository.create(dto, userId);
    }

    async update(id: number, dto: UpdateIncomeDTO, userId: number): Promise<IncomeActionResult> {
        if (dto.importe !== undefined && (!Number.isFinite(dto.importe) || dto.importe <= 0)) {
            return { ok: false, message: "El importe debe ser un número mayor a 0" };
        }
        if (
            dto.importe_real !== undefined &&
            dto.importe_real !== null &&
            (!Number.isFinite(dto.importe_real) || dto.importe_real < 0)
        ) {
            return { ok: false, message: "El importe real debe ser un número válido" };
        }
        if (dto.tipo_ingreso !== undefined && !VALID_INCOME_TYPES.has(dto.tipo_ingreso)) {
            return { ok: false, message: "Tipo de ingreso inválido" };
        }
        return this.repository.update(id, dto, userId);
    }

    async authorize(id: number, userId: number): Promise<IncomeActionResult> {
        return this.repository.authorize(id, userId);
    }

    async reject(id: number, userId: number, reason?: string): Promise<IncomeActionResult> {
        return this.repository.reject(id, userId, reason);
    }

    async changeStatus(
        id: number,
        status: number,
        userId: number
    ): Promise<IncomeActionResult> {
        if (!VALID_INCOME_STATUSES.has(status)) {
            return { ok: false, message: "Estatus de ingreso inválido" };
        }
        return this.repository.changeStatus(id, status as IncomeStatus, userId);
    }

    async delete(id: number, userId: number): Promise<IncomeActionResult> {
        return this.repository.delete(id, userId);
    }
}
