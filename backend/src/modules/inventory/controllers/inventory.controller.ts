import { Request, Response } from "express";
import { sendResponse } from "../../../core/response";
import { InventoryService } from "../services/inventory.service";

export class InventoryController {
    constructor(private readonly service: InventoryService) {}

    async getInventoryAll(req: Request, res: Response) {
        try {
            const search = req.query.search ? String(req.query.search) : undefined;
            const inventario = await this.service.getInventoryAll(search);
            return sendResponse(res, 200, "Inventario general", { inventario });
        } catch (error) {
            console.error("Error in getInventoryAll:", error);
            return sendResponse(res, 500, "Error obteniendo inventario general");
        }
    }

    async getInventoryByDateRange(req: Request, res: Response) {
        try {
            const startDate = req.query.startDate
                ? String(req.query.startDate)
                : req.body?.startDate
                ? String(req.body.startDate)
                : undefined;
            const endDate = req.query.endDate
                ? String(req.query.endDate)
                : req.body?.endDate
                ? String(req.body.endDate)
                : undefined;

            const result = await this.service.getInventoryByDateRange(startDate, endDate);
            return sendResponse(res, 200, "Inventario por rango de fechas", result);
        } catch (error) {
            console.error("Error in getInventoryByDateRange:", error);
            return sendResponse(res, 500, "Error obteniendo inventario por rango de fechas");
        }
    }

    async getProductEvents(req: Request, res: Response) {
        try {
            const rawId = req.query.productoId ?? req.query.producto_id ?? req.body?.producto_id;
            const productoId = Number(rawId);
            if (!productoId || productoId <= 0) {
                return sendResponse(res, 400, "productoId es requerido y debe ser válido");
            }

            const startDate = req.query.startDate
                ? String(req.query.startDate)
                : req.body?.startDate
                ? String(req.body.startDate)
                : undefined;
            const endDate = req.query.endDate
                ? String(req.query.endDate)
                : req.body?.endDate
                ? String(req.body.endDate)
                : undefined;

            const result = await this.service.getProductEvents(productoId, startDate, endDate);
            return sendResponse(res, 200, "Eventos del producto", result);
        } catch (error) {
            console.error("Error in getProductEvents:", error);
            return sendResponse(res, 500, "Error obteniendo eventos del producto");
        }
    }

    async getLossNoteProducts(req: Request, res: Response) {
        try {
            const rawId = req.query.eventId ?? req.query.eid ?? req.body?.eid ?? req.body?.eventId;
            const eventId = Number(rawId);
            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "eventId es requerido y debe ser válido");
            }

            const products = await this.service.getLossNoteProducts(eventId, true);
            return sendResponse(res, 200, "Productos agregados en nota de pérdida", {
                eventId,
                products,
            });
        } catch (error) {
            console.error("Error in getLossNoteProducts:", error);
            return sendResponse(res, 500, "Error obteniendo productos de nota de pérdida");
        }
    }

    async getLossNoteReport(req: Request, res: Response) {
        try {
            const rawId = req.query.eventId ?? req.query.eid ?? req.body?.eid ?? req.body?.eventId;
            const eventId = Number(rawId);
            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "eventId es requerido y debe ser válido");
            }

            const products = await this.service.getLossNoteProducts(eventId, false);
            return sendResponse(res, 200, "Reporte de productos de nota de pérdida", {
                eventId,
                products,
            });
        } catch (error) {
            console.error("Error in getLossNoteReport:", error);
            return sendResponse(res, 500, "Error obteniendo reporte de nota de pérdida");
        }
    }

    async getDayCategories(req: Request, res: Response) {
        try {
            const categorias = await this.service.getDayCategories();
            return sendResponse(res, 200, "Categorías de inventario por día", { categorias });
        } catch (error) {
            console.error("Error in getDayCategories:", error);
            return sendResponse(res, 500, "Error obteniendo categorías");
        }
    }

    async getDayMatrix(req: Request, res: Response) {
        try {
            const startDate = req.query.start_date ? String(req.query.start_date) : undefined;
            const days = req.query.days ? Number(req.query.days) : undefined;
            const categoria = req.query.categoria ? Number(req.query.categoria) : null;
            const q = req.query.q ? String(req.query.q) : "";
            const maintenance =
                req.query.maintenance !== undefined
                    ? String(req.query.maintenance) === "1" || String(req.query.maintenance) === "true"
                    : true;

            const result = await this.service.getDayMatrix({
                startDate,
                days,
                categoria: categoria && !isNaN(categoria) ? categoria : null,
                q,
                maintenance,
            });
            return sendResponse(res, 200, "Matriz de inventario por día", result);
        } catch (error) {
            console.error("Error in getDayMatrix:", error);
            return sendResponse(res, 500, "Error obteniendo matriz de inventario por día");
        }
    }

    async getDayDetail(req: Request, res: Response) {
        try {
            const date = req.query.date ? String(req.query.date) : undefined;
            const categoria = req.query.categoria ? Number(req.query.categoria) : null;
            const q = req.query.q ? String(req.query.q) : "";
            const maintenance =
                req.query.maintenance !== undefined
                    ? String(req.query.maintenance) === "1" || String(req.query.maintenance) === "true"
                    : true;

            const result = await this.service.getDayDetail({
                date,
                categoria: categoria && !isNaN(categoria) ? categoria : null,
                q,
                maintenance,
            });
            return sendResponse(res, 200, "Desglose por evento del día", result);
        } catch (error) {
            console.error("Error in getDayDetail:", error);
            return sendResponse(res, 500, "Error obteniendo desglose del día");
        }
    }

    async getDayEventDetail(req: Request, res: Response) {
        try {
            const id = Number(req.params.id ?? req.query.id);
            if (!id || id <= 0) {
                return sendResponse(res, 400, "Evento inválido");
            }

            const result = await this.service.getDayEventDetail(id);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }

            return sendResponse(res, 200, "Detalle del evento", result);
        } catch (error) {
            console.error("Error in getDayEventDetail:", error);
            return sendResponse(res, 500, "Error obteniendo detalle del evento");
        }
    }

    async getMaintenanceInfo(req: Request, res: Response) {
        try {
            const categorias = await this.service.getMaintenanceInfo();
            return sendResponse(res, 200, "Información de días de mantenimiento", { categorias });
        } catch (error) {
            console.error("Error in getMaintenanceInfo:", error);
            return sendResponse(res, 500, "Error obteniendo información de mantenimiento");
        }
    }
}
