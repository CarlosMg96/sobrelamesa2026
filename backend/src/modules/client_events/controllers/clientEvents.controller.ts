import { Request, Response } from "express";
import { sendResponse } from "../../../core/response";
import { ClientEventsFilter } from "../interfaces/clientEvents.interface";
import { ClientEventsService } from "../services/clientEvents.service";

function parseFilters(req: Request): ClientEventsFilter {
    const filter: ClientEventsFilter = {};

    if (req.query.status !== undefined && req.query.status !== "") {
        const parsedStatus = Number(req.query.status);
        if (!Number.isNaN(parsedStatus)) {
            filter.status = parsedStatus;
        }
    }

    if (req.query.dateFrom && String(req.query.dateFrom).trim() !== "") {
        filter.dateFrom = String(req.query.dateFrom).trim();
    }

    if (req.query.dateTo && String(req.query.dateTo).trim() !== "") {
        filter.dateTo = String(req.query.dateTo).trim();
    }

    if (req.query.search && String(req.query.search).trim() !== "") {
        filter.search = String(req.query.search).trim();
    }

    const sortBy = req.query.sortBy ? String(req.query.sortBy) : undefined;
    if (
        sortBy === "id" ||
        sortBy === "fecha_evento" ||
        sortBy === "total_cotizacion" ||
        sortBy === "perdidas"
    ) {
        filter.sortBy = sortBy;
    }

    const sortDir = req.query.sortDir ? String(req.query.sortDir).toLowerCase() : undefined;
    if (sortDir === "asc" || sortDir === "desc") {
        filter.sortDir = sortDir;
    }

    return filter;
}

export class ClientEventsController {
    constructor(private readonly service: ClientEventsService) {}

    async search(req: Request, res: Response) {
        try {
            const rawTerm = req.query.q ?? req.query.term ?? "";
            const term = String(rawTerm).trim();
            const result = await this.service.search(term);
            return sendResponse(res, 200, "Resultados de búsqueda", result);
        } catch (error) {
            console.error("Error in ClientEventsController.search:", error);
            return sendResponse(res, 500, "Error buscando clientes y empresas");
        }
    }

    async getClientEvents(req: Request, res: Response) {
        try {
            const clientId = Number(req.params.clientId);
            if (!clientId || Number.isNaN(clientId) || clientId <= 0) {
                return sendResponse(res, 400, "clientId es requerido y debe ser válido");
            }

            const filter = parseFilters(req);
            const type = req.query.type ? String(req.query.type).toLowerCase() : "cliente";

            const result =
                type === "company" || type === "empresa"
                    ? await this.service.getCompanyEvents(clientId, filter)
                    : await this.service.getClientEvents(clientId, filter);

            return sendResponse(res, 200, "Eventos del cliente", result);
        } catch (error) {
            console.error("Error in ClientEventsController.getClientEvents:", error);
            return sendResponse(res, 500, "Error obteniendo eventos del cliente");
        }
    }

    async getCompanyEvents(req: Request, res: Response) {
        try {
            const companyId = Number(req.params.companyId);
            if (!companyId || Number.isNaN(companyId) || companyId <= 0) {
                return sendResponse(res, 400, "companyId es requerido y debe ser válido");
            }

            const filter = parseFilters(req);
            const result = await this.service.getCompanyEvents(companyId, filter);

            return sendResponse(res, 200, "Eventos de la empresa", result);
        } catch (error) {
            console.error("Error in ClientEventsController.getCompanyEvents:", error);
            return sendResponse(res, 500, "Error obteniendo eventos de la empresa");
        }
    }
}
