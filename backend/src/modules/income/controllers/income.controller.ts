import fs from "fs";
import path from "path";
import { Request, Response } from "express";
import { IncomeType } from "../../../constants/status_events";
import { sendResponse } from "../../../core/response";
import {
    CreateIncomeDTO,
    IncomeListFilters,
    UpdateIncomeDTO,
} from "../interfaces/income.interface";
import { INCOME_COMPROBANTES_DIR } from "../mappers/income.mapper";
import { IncomeService } from "../services/income.service";

export class IncomeController {
    constructor(private readonly service: IncomeService) {}

    private getUserId(req: Request): number {
        const user = (req as any).user || {};
        return Number(user.id ?? user.userId ?? 0) || 0;
    }

    private parseFilters(req: Request): IncomeListFilters {
        const q = req.query;

        let startDate = q.startDate ? String(q.startDate).trim() : undefined;
        let endDate = q.endDate ? String(q.endDate).trim() : undefined;

        // Compatibilidad con formato legacy filterDate="YYYY-MM-DD|YYYY-MM-DD"
        if (!startDate && !endDate && q.filterDate) {
            const raw = String(q.filterDate).trim();
            if (raw && raw !== "all" && raw.includes("|")) {
                const [s, e] = raw.split("|");
                startDate = s?.trim() || undefined;
                endDate = e?.trim() || undefined;
            }
        }

        const rawOrder = String(q.orderBy ?? q.OrderBy ?? "DESC").toUpperCase();
        const orderBy: "DESC" | "ASC" = rawOrder === "ASC" ? "ASC" : "DESC";

        const rawDateField = String(q.dateField ?? "created_at").toLowerCase();
        const dateField: "created_at" | "fecha" =
            rawDateField === "fecha" ? "fecha" : "created_at";

        const rawEventoId = q.eventoId ?? q.evento_id;
        const eventoId =
            rawEventoId !== undefined && rawEventoId !== ""
                ? Number(rawEventoId)
                : undefined;

        return {
            pageNumber: Number(q.pageNumber ?? q.page) || 1,
            pageLength: Number(q.pageLength ?? q.perPage ?? q.limit) || 10,
            search:
                q.search !== undefined
                    ? String(q.search)
                    : q.dataSearch !== undefined
                    ? String(q.dataSearch)
                    : undefined,
            status:
                q.status !== undefined
                    ? String(q.status)
                    : q.filterStatus !== undefined
                    ? String(q.filterStatus)
                    : undefined,
            formaPago:
                q.formaPago !== undefined
                    ? String(q.formaPago)
                    : q.filterFormaPago !== undefined
                    ? String(q.filterFormaPago)
                    : undefined,
            tipoIngreso:
                q.tipoIngreso !== undefined
                    ? String(q.tipoIngreso)
                    : q.filterTipoIngreso !== undefined
                    ? String(q.filterTipoIngreso)
                    : undefined,
            startDate,
            endDate,
            dateField,
            orderBy,
            eventoId: eventoId && Number.isFinite(eventoId) ? eventoId : undefined,
        };
    }

    async list(req: Request, res: Response) {
        try {
            const filters = this.parseFilters(req);
            const result = await this.service.list(filters);
            return sendResponse(res, 200, "Listado de ingresos", result);
        } catch (error) {
            console.error("Error in IncomeController.list:", error);
            return sendResponse(res, 500, "Error obteniendo listado de ingresos");
        }
    }

    async exportCsv(req: Request, res: Response) {
        try {
            const filters = this.parseFilters(req);
            const csv = await this.service.exportCsv(filters);
            const today = new Date().toISOString().slice(0, 10);
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="ingresos_${today}.csv"`
            );
            return res.status(200).send(csv);
        } catch (error) {
            console.error("Error in IncomeController.exportCsv:", error);
            return sendResponse(res, 500, "Error exportando ingresos a CSV");
        }
    }

    async getById(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Folio de ingreso inválido");
            }
            const detail = await this.service.getById(id);
            if (!detail) {
                return sendResponse(res, 404, `No se encontró el ingreso con folio ${id}`);
            }
            return sendResponse(res, 200, "Detalle de ingreso", detail);
        } catch (error) {
            console.error("Error in IncomeController.getById:", error);
            return sendResponse(res, 500, "Error obteniendo detalle del ingreso");
        }
    }

    async create(req: Request, res: Response) {
        try {
            const b = req.body || {};
            const dto: CreateIncomeDTO = {
                evento_id: Number(b.evento_id ?? b.eventoId),
                importe: Number(b.importe),
                importe_real:
                    b.importe_real !== undefined && b.importe_real !== "" && b.importe_real !== null
                        ? Number(b.importe_real)
                        : undefined,
                fecha: String(b.fecha || ""),
                fecha_devolucion: b.fecha_devolucion ? String(b.fecha_devolucion) : null,
                forma_pago: Number(b.forma_pago ?? b.formaPago ?? 0),
                concepto: String(b.concepto || ""),
                num_factura: b.num_factura !== undefined ? String(b.num_factura) : "0",
                tipo_ingreso: (b.tipo_ingreso ?? b.tipoIngreso ?? IncomeType.Abono) as IncomeType,
                deposito:
                    b.deposito !== undefined && b.deposito !== "" && b.deposito !== null
                        ? Number(b.deposito)
                        : undefined,
                evidenceBase64: b.evidenceBase64 ?? b.comprobanteBase64,
                evidenceFilename: b.evidenceFilename ?? b.comprobanteFilename,
            };

            const result = await this.service.create(dto, this.getUserId(req));
            if (!result.ok) {
                return sendResponse(res, 400, result.message);
            }
            return sendResponse(res, 201, result.message, { income: result.income });
        } catch (error) {
            console.error("Error in IncomeController.create:", error);
            return sendResponse(res, 500, "Error al registrar el ingreso");
        }
    }

    async update(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Folio de ingreso inválido");
            }

            const b = req.body || {};
            const dto: UpdateIncomeDTO = {};

            if (b.importe !== undefined) dto.importe = Number(b.importe);
            if (b.importe_real !== undefined && b.importe_real !== "") {
                dto.importe_real = Number(b.importe_real);
            }
            if (b.fecha !== undefined) dto.fecha = String(b.fecha);
            if (b.fecha_devolucion !== undefined) {
                dto.fecha_devolucion = b.fecha_devolucion ? String(b.fecha_devolucion) : null;
            }
            if (b.forma_pago !== undefined || b.formaPago !== undefined) {
                dto.forma_pago = Number(b.forma_pago ?? b.formaPago);
            }
            if (b.concepto !== undefined) dto.concepto = String(b.concepto);
            if (b.num_factura !== undefined) dto.num_factura = String(b.num_factura);
            if (b.tipo_ingreso !== undefined || b.tipoIngreso !== undefined) {
                dto.tipo_ingreso = (b.tipo_ingreso ?? b.tipoIngreso) as IncomeType;
            }
            if (b.evidenceBase64 || b.comprobanteBase64) {
                dto.evidenceBase64 = b.evidenceBase64 ?? b.comprobanteBase64;
                dto.evidenceFilename = b.evidenceFilename ?? b.comprobanteFilename;
            }

            const result = await this.service.update(id, dto, this.getUserId(req));
            if (!result.ok) {
                return sendResponse(res, 400, result.message);
            }
            return sendResponse(res, 200, result.message, { income: result.income });
        } catch (error) {
            console.error("Error in IncomeController.update:", error);
            return sendResponse(res, 500, "Error al actualizar el ingreso");
        }
    }

    async authorize(req: Request, res: Response) {
        try {
            const id = Number(req.params.id ?? req.body?.folio);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Folio de ingreso requerido");
            }
            const result = await this.service.authorize(id, this.getUserId(req));
            if (!result.ok) {
                return sendResponse(res, 400, result.message, { income: result.income ?? null });
            }
            return sendResponse(res, 200, result.message, { income: result.income });
        } catch (error) {
            console.error("Error in IncomeController.authorize:", error);
            return sendResponse(res, 500, "Error al autorizar el ingreso");
        }
    }

    async reject(req: Request, res: Response) {
        try {
            const id = Number(req.params.id ?? req.body?.folio);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Folio de ingreso requerido");
            }
            const reason = req.body?.reason ? String(req.body.reason) : undefined;
            const result = await this.service.reject(id, this.getUserId(req), reason);
            if (!result.ok) {
                return sendResponse(res, 400, result.message, { income: result.income ?? null });
            }
            return sendResponse(res, 200, result.message, { income: result.income });
        } catch (error) {
            console.error("Error in IncomeController.reject:", error);
            return sendResponse(res, 500, "Error al rechazar el ingreso");
        }
    }

    async changeStatus(req: Request, res: Response) {
        try {
            const id = Number(req.params.id);
            const status = Number(req.body?.status);
            if (!id || id <= 0 || Number.isNaN(status)) {
                return sendResponse(res, 400, "Folio y estatus válidos son requeridos");
            }
            const result = await this.service.changeStatus(id, status, this.getUserId(req));
            if (!result.ok) {
                return sendResponse(res, 400, result.message, { income: result.income ?? null });
            }
            return sendResponse(res, 200, result.message, { income: result.income });
        } catch (error) {
            console.error("Error in IncomeController.changeStatus:", error);
            return sendResponse(res, 500, "Error al cambiar el estatus del ingreso");
        }
    }

    async remove(req: Request, res: Response) {
        try {
            const id = Number(req.params.id ?? req.body?.folio);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Folio de ingreso requerido");
            }
            const result = await this.service.delete(id, this.getUserId(req));
            if (!result.ok) {
                return sendResponse(res, 400, result.message, { income: result.income ?? null });
            }
            return sendResponse(res, 200, result.message, { income: result.income });
        } catch (error) {
            console.error("Error in IncomeController.remove:", error);
            return sendResponse(res, 500, "Error al eliminar el ingreso");
        }
    }

    async getEvidence(req: Request, res: Response) {
        try {
            const rawName = String(req.params.filename || "");
            const safeName = path.basename(rawName);
            if (!safeName || safeName !== rawName) {
                return res.status(400).send("Nombre de archivo inválido");
            }
            const filePath = path.join(INCOME_COMPROBANTES_DIR, safeName);
            if (!fs.existsSync(filePath)) {
                return res.status(404).send("Comprobante no encontrado");
            }
            return res.sendFile(filePath);
        } catch (error) {
            console.error("Error in IncomeController.getEvidence:", error);
            return res.status(500).send("Error al obtener comprobante");
        }
    }
}
