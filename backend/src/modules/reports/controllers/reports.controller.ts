import { Request, Response } from "express";
import { sendResponse } from "../../../core/response";
import { ReportsService } from "../services/reports.service";

const queryString = (val: unknown): string | undefined => {
    if (val === undefined || val === null) return undefined;
    const str = String(val).trim();
    return str.length > 0 ? str : undefined;
};

const queryNumber = (val: unknown): number | undefined => {
    if (val === undefined || val === null || val === "") return undefined;
    const num = Number(val);
    return Number.isFinite(num) ? num : undefined;
};

export class ReportsController {
    constructor(private readonly service: ReportsService) {}

    async getSummary(req: Request, res: Response) {
        try {
            const startDate = queryString(req.query.startDate);
            const endDate = queryString(req.query.endDate);
            const data = await this.service.getSummary(startDate, endDate);
            return sendResponse(res, 200, "Resumen de reportes", data);
        } catch (error) {
            console.error("Error in ReportsController.getSummary:", error);
            return sendResponse(res, 500, "Error obteniendo resumen de reportes");
        }
    }

    async getSalesBySolver(req: Request, res: Response) {
        try {
            const data = await this.service.getSalesBySolver({
                startDate: queryString(req.query.startDate),
                endDate: queryString(req.query.endDate),
                dateBy: queryString(req.query.dateBy),
                agenteId: queryNumber(req.query.agenteId ?? req.query.id_agente),
                status: queryString(req.query.status),
            });
            return sendResponse(res, 200, "Ventas por Table Solver", data);
        } catch (error) {
            console.error("Error in ReportsController.getSalesBySolver:", error);
            return sendResponse(res, 500, "Error obteniendo ventas por Table Solver");
        }
    }

    async getTopProducts(req: Request, res: Response) {
        try {
            const data = await this.service.getTopProducts({
                startDate: queryString(req.query.startDate),
                endDate: queryString(req.query.endDate),
                mode: queryString(req.query.mode),
                limit: queryNumber(req.query.limit),
                categoriaId: queryNumber(req.query.categoriaId),
                search: queryString(req.query.search),
            });
            return sendResponse(res, 200, "Top productos", data);
        } catch (error) {
            console.error("Error in ReportsController.getTopProducts:", error);
            return sendResponse(res, 500, "Error obteniendo top de productos");
        }
    }

    async getTopClients(req: Request, res: Response) {
        try {
            const data = await this.service.getTopClients({
                startDate: queryString(req.query.startDate),
                endDate: queryString(req.query.endDate),
                agenteId: queryNumber(req.query.agenteId ?? req.query.id_agente),
                sortBy: queryString(req.query.sortBy),
                limit: queryNumber(req.query.limit),
            });
            return sendResponse(res, 200, "Top clientes", data);
        } catch (error) {
            console.error("Error in ReportsController.getTopClients:", error);
            return sendResponse(res, 500, "Error obteniendo top de clientes");
        }
    }

    async getProductsLosses(req: Request, res: Response) {
        try {
            const data = await this.service.getProductsLosses({
                startDate: queryString(req.query.startDate),
                endDate: queryString(req.query.endDate),
                limit: queryNumber(req.query.limit),
            });
            return sendResponse(res, 200, "Reporte de pérdidas y notas de pérdida", data);
        } catch (error) {
            console.error("Error in ReportsController.getProductsLosses:", error);
            return sendResponse(res, 500, "Error obteniendo reporte de pérdidas");
        }
    }

    async getPaymentMethods(req: Request, res: Response) {
        try {
            const data = await this.service.getPaymentMethods(
                queryString(req.query.startDate),
                queryString(req.query.endDate)
            );
            return sendResponse(res, 200, "Resumen por métodos de pago", data);
        } catch (error) {
            console.error("Error in ReportsController.getPaymentMethods:", error);
            return sendResponse(res, 500, "Error obteniendo resumen de métodos de pago");
        }
    }

    async getLoginAttempts(req: Request, res: Response) {
        try {
            const data = await this.service.getLoginAttempts({
                startDate: queryString(req.query.startDate),
                endDate: queryString(req.query.endDate),
                status: queryString(req.query.status),
                search: queryString(req.query.search),
                limit: queryNumber(req.query.limit),
            });
            return sendResponse(res, 200, "Historial de intentos de acceso", data);
        } catch (error) {
            console.error("Error in ReportsController.getLoginAttempts:", error);
            return sendResponse(res, 500, "Error obteniendo intentos de acceso");
        }
    }
}
