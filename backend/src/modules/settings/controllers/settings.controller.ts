import { Request, Response } from "express";
import { sendResponse } from "../../../core/response";
import { SettingsService, SettingsServiceError } from "../services/settings.service";

export class SettingsController {
    constructor(private readonly service: SettingsService) {}

    private handleError(res: Response, error: unknown, fallbackMessage: string) {
        if (error instanceof SettingsServiceError) {
            return sendResponse(res, error.statusCode, error.message);
        }
        console.error(fallbackMessage, error);
        return sendResponse(res, 500, fallbackMessage);
    }

    private parseId(raw: unknown): number | null {
        const parsed = Number(raw);
        return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
    }

    private getActorUserId(req: Request): number | null {
        const raw = (req as any).user?.id;
        const parsed = Number(raw);
        return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
    }

    // =========================================================================
    // SUMMARY
    // =========================================================================
    async getSummary(_req: Request, res: Response) {
        try {
            const summary = await this.service.getSummary();
            return sendResponse(res, 200, "Resumen de configuración", { summary });
        } catch (error) {
            return this.handleError(res, error, "Error obteniendo resumen de configuración");
        }
    }

    // =========================================================================
    // HOLIDAYS
    // =========================================================================
    async listHolidays(req: Request, res: Response) {
        try {
            const year = req.query.year !== undefined ? String(req.query.year) : undefined;
            const holidays = await this.service.listHolidays(year);
            return sendResponse(res, 200, "Listado de días feriados", { holidays });
        } catch (error) {
            return this.handleError(res, error, "Error obteniendo días feriados");
        }
    }

    async createHoliday(req: Request, res: Response) {
        try {
            const body = req.body || {};
            const holiday = await this.service.createHoliday({
                fecha: body.fecha,
                nombre: body.nombre,
                tipo: body.tipo,
                bloqueado: body.bloqueado,
                tipo_accion: body.tipo_accion,
                costo_extra: body.costo_extra,
                porcentaje_extra: body.porcentaje_extra,
                forzar_tipo_horario: body.forzar_tipo_horario,
                notas: body.notas,
                created_by: this.getActorUserId(req),
            });
            return sendResponse(res, 201, "Día feriado creado correctamente", { holiday });
        } catch (error) {
            return this.handleError(res, error, "Error creando día feriado");
        }
    }

    async updateHoliday(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de día feriado inválido");
            }
            const body = req.body || {};
            const holiday = await this.service.updateHoliday(id, {
                fecha: body.fecha,
                nombre: body.nombre,
                tipo: body.tipo,
                bloqueado: body.bloqueado,
                tipo_accion: body.tipo_accion,
                costo_extra: body.costo_extra,
                porcentaje_extra: body.porcentaje_extra,
                forzar_tipo_horario: body.forzar_tipo_horario,
                notas: body.notas,
            });
            return sendResponse(res, 200, "Día feriado actualizado correctamente", { holiday });
        } catch (error) {
            return this.handleError(res, error, "Error actualizando día feriado");
        }
    }

    async toggleHolidayBlocked(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de día feriado inválido");
            }
            const holiday = await this.service.toggleHolidayBlocked(id);
            const estadoTexto = holiday.bloqueado
                ? "bloqueado (alerta activa)"
                : "desbloqueado (habilitado sin alerta)";
            return sendResponse(
                res,
                200,
                `El día ${holiday.fecha} (${holiday.nombre}) ahora está ${estadoTexto}.`,
                { holiday }
            );
        } catch (error) {
            return this.handleError(res, error, "Error cambiando estado del día feriado");
        }
    }

    async deleteHoliday(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de día feriado inválido");
            }
            await this.service.deleteHoliday(id);
            return sendResponse(res, 200, "Fecha eliminada correctamente");
        } catch (error) {
            return this.handleError(res, error, "Error eliminando día feriado");
        }
    }

    async seedHolidays(req: Request, res: Response) {
        try {
            const year = req.body?.year ?? req.query?.year;
            const result = await this.service.seedHolidaysForYear(year);
            const msg =
                result.inserted > 0
                    ? `Se cargaron ${result.inserted} días feriados oficiales de México para ${result.year}.`
                    : `Los días feriados oficiales de México para ${result.year} ya estaban cargados.`;
            return sendResponse(res, 200, msg, result);
        } catch (error) {
            return this.handleError(res, error, "Error cargando días feriados de México");
        }
    }

    // =========================================================================
    // POLICIES
    // =========================================================================
    async listPolicies(req: Request, res: Response) {
        try {
            const includeInactive =
                String(req.query.includeInactive || "").toLowerCase() === "true" ||
                String(req.query.includeInactive || "") === "1";
            const policies = await this.service.listPolicies(includeInactive);
            return sendResponse(res, 200, "Listado de políticas", { policies });
        } catch (error) {
            return this.handleError(res, error, "Error obteniendo políticas");
        }
    }

    async createPolicy(req: Request, res: Response) {
        try {
            const body = req.body || {};
            const policy = await this.service.createPolicy({
                politicas: body.politicas,
                type_politicas: body.type_politicas,
                row_order: body.row_order ?? body.position ?? body.orden,
                created_for: this.getActorUserId(req),
            });
            return sendResponse(res, 201, "Política creada correctamente", { policy });
        } catch (error) {
            return this.handleError(res, error, "Error creando política");
        }
    }

    async updatePolicy(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de política inválido");
            }
            const body = req.body || {};
            const policy = await this.service.updatePolicy(id, {
                politicas: body.politicas,
                type_politicas: body.type_politicas,
                row_order: body.row_order ?? body.position ?? body.orden,
                status: body.status,
                created_for: this.getActorUserId(req),
            });
            return sendResponse(res, 200, "Política actualizada correctamente", { policy });
        } catch (error) {
            return this.handleError(res, error, "Error actualizando política");
        }
    }

    async togglePolicyStatus(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de política inválido");
            }
            const policy = await this.service.togglePolicyStatus(id);
            const msg =
                policy.status === 1
                    ? "Política activada correctamente"
                    : "Política desactivada correctamente";
            return sendResponse(res, 200, msg, { policy });
        } catch (error) {
            return this.handleError(res, error, "Error cambiando estatus de política");
        }
    }

    async deletePolicy(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de política inválido");
            }
            const permanent =
                String(req.query.permanent || "").toLowerCase() === "true" ||
                String(req.query.permanent || "") === "1";
            await this.service.deletePolicy(id, permanent);
            return sendResponse(
                res,
                200,
                permanent ? "Política eliminada permanentemente" : "Política desactivada correctamente"
            );
        } catch (error) {
            return this.handleError(res, error, "Error eliminando política");
        }
    }

    async reorderPolicies(req: Request, res: Response) {
        try {
            const items = req.body?.items ?? req.body?.policies ?? req.body?.list_politicas;
            const policies = await this.service.reorderPolicies(items);
            return sendResponse(res, 200, "Orden de políticas guardado correctamente", { policies });
        } catch (error) {
            return this.handleError(res, error, "Error reordenando políticas");
        }
    }

    // =========================================================================
    // EVENT TYPES (tipo_evento)
    // =========================================================================
    async listEventTypes(req: Request, res: Response) {
        try {
            const includeInactive =
                req.query.includeInactive === undefined
                    ? true
                    : String(req.query.includeInactive).toLowerCase() === "true" ||
                      String(req.query.includeInactive) === "1";
            const eventTypes = await this.service.listEventTypes(includeInactive);
            return sendResponse(res, 200, "Catálogo de tipos de evento", { eventTypes });
        } catch (error) {
            return this.handleError(res, error, "Error obteniendo tipos de evento");
        }
    }

    async createEventType(req: Request, res: Response) {
        try {
            const eventType = await this.service.createEventType({
                evento: req.body?.evento,
            });
            return sendResponse(res, 201, "Tipo de evento creado correctamente", { eventType });
        } catch (error) {
            return this.handleError(res, error, "Error creando tipo de evento");
        }
    }

    async updateEventType(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de tipo de evento inválido");
            }
            const eventType = await this.service.updateEventType(id, {
                evento: req.body?.evento,
                status: req.body?.status,
            });
            return sendResponse(res, 200, "Tipo de evento actualizado correctamente", { eventType });
        } catch (error) {
            return this.handleError(res, error, "Error actualizando tipo de evento");
        }
    }

    async toggleEventTypeStatus(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de tipo de evento inválido");
            }
            const eventType = await this.service.toggleEventTypeStatus(id);
            const msg =
                eventType.status === 1
                    ? "Tipo de evento activado correctamente"
                    : "Tipo de evento desactivado correctamente";
            return sendResponse(res, 200, msg, { eventType });
        } catch (error) {
            return this.handleError(res, error, "Error cambiando estatus del tipo de evento");
        }
    }

    async deleteEventType(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de tipo de evento inválido");
            }
            await this.service.deleteEventType(id);
            return sendResponse(res, 200, "Tipo de evento desactivado correctamente");
        } catch (error) {
            return this.handleError(res, error, "Error eliminando tipo de evento");
        }
    }
}
