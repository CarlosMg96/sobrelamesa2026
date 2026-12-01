import { Response } from "express";
import { sendResponse } from "../../../core/response";
import { AuthRequest } from "../../../middlewares/auth";
import {
    ConfirmReceivedItemInput,
    WarehouseColumn,
    WarehouseRangePreset,
} from "../interfaces/warehouse.interface";
import { isValidWarehouseColumn } from "../mappers/warehouse.mapper";
import { WarehouseService } from "../services/warehouse.service";

const VALID_RANGES: readonly WarehouseRangePreset[] = [
    "default",
    "week",
    "month",
    "collected",
    "all",
];

export class WarehouseController {
    constructor(private readonly service: WarehouseService) {}

    async getWarehouseEvents(req: AuthRequest, res: Response) {
        try {
            const search = req.query.search ? String(req.query.search) : undefined;
            const rawRange = req.query.range ? String(req.query.range) : "default";
            const range: WarehouseRangePreset = (VALID_RANGES as readonly string[]).includes(rawRange)
                ? (rawRange as WarehouseRangePreset)
                : "default";

            const startDate = req.query.startDate ? String(req.query.startDate) : undefined;
            const endDate = req.query.endDate ? String(req.query.endDate) : undefined;

            const rawColumn = req.query.column ? String(req.query.column) : "";
            const column: WarehouseColumn | "" =
                rawColumn && isValidWarehouseColumn(rawColumn) ? rawColumn : "";

            const statusEntrega =
                req.query.statusEntrega !== undefined && req.query.statusEntrega !== ""
                    ? Number(req.query.statusEntrega)
                    : null;
            const statusRecibido =
                req.query.statusRecibido !== undefined && req.query.statusRecibido !== ""
                    ? Number(req.query.statusRecibido)
                    : null;
            const agenteId =
                req.query.agenteId !== undefined && req.query.agenteId !== ""
                    ? Number(req.query.agenteId)
                    : null;

            const events = await this.service.getWarehouseEvents({
                search,
                range,
                startDate,
                endDate,
                column,
                statusEntrega: Number.isFinite(statusEntrega) ? statusEntrega : null,
                statusRecibido: Number.isFinite(statusRecibido) ? statusRecibido : null,
                agenteId: Number.isFinite(agenteId) ? agenteId : null,
            });

            return sendResponse(res, 200, "Eventos en curso obtenidos", {
                events,
                total: events.length,
            });
        } catch (error) {
            console.error("Error in getWarehouseEvents:", error);
            return sendResponse(res, 500, "Error al obtener eventos en curso");
        }
    }

    async getEventDetail(req: AuthRequest, res: Response) {
        try {
            const eventId = Number(req.params.id);
            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "ID de evento inválido");
            }

            const detail = await this.service.getEventDetailById(eventId);
            if (!detail) {
                return sendResponse(res, 404, "Evento no encontrado");
            }

            return sendResponse(res, 200, "Detalle del evento obtenido", detail);
        } catch (error) {
            console.error("Error in getEventDetail:", error);
            return sendResponse(res, 500, "Error al obtener el detalle del evento");
        }
    }

    async updateWarehouseColumn(req: AuthRequest, res: Response) {
        try {
            const eventId = Number(req.params.id);
            const targetColumn = String(req.body?.targetColumn ?? req.body?.target_column ?? "").trim();

            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "ID de evento inválido");
            }
            if (!isValidWarehouseColumn(targetColumn)) {
                return sendResponse(res, 400, "Columna destino no válida");
            }

            const event = await this.service.updateWarehouseColumn(eventId, targetColumn);
            if (!event) {
                return sendResponse(res, 404, "Evento no encontrado");
            }

            return sendResponse(res, 200, "Estado de almacén actualizado con éxito", { event });
        } catch (error) {
            console.error("Error in updateWarehouseColumn:", error);
            return sendResponse(res, 500, "Error al actualizar el estado de almacén");
        }
    }

    async updateStatusEntrega(req: AuthRequest, res: Response) {
        try {
            const eventId = Number(req.params.id);
            const statusEntrega = Number(req.body?.statusEntrega ?? req.body?.status);

            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "ID de evento inválido");
            }
            if (!Number.isFinite(statusEntrega)) {
                return sendResponse(res, 400, "statusEntrega es requerido");
            }

            const event = await this.service.updateStatusEntrega(eventId, statusEntrega);
            if (!event) {
                return sendResponse(res, 404, "Evento no encontrado");
            }

            return sendResponse(res, 200, "Estatus de entrega actualizado", { event });
        } catch (error) {
            console.error("Error in updateStatusEntrega:", error);
            return sendResponse(res, 500, "Error al actualizar estatus de entrega");
        }
    }

    async updateReceivedQuantity(req: AuthRequest, res: Response) {
        try {
            const eventId = Number(req.params.id);
            const productoId = Number(req.body?.productoId ?? req.body?.producto_id);
            const cantidadRecibida = Number(
                req.body?.cantidadRecibida ?? req.body?.cantidad_recibida
            );
            const rowPosition =
                req.body?.rowPosition !== undefined
                    ? Number(req.body.rowPosition)
                    : req.body?.row_position !== undefined
                    ? Number(req.body.row_position)
                    : undefined;

            if (!eventId || eventId <= 0 || !productoId || productoId <= 0) {
                return sendResponse(res, 400, "eventId y productoId son requeridos");
            }
            if (!Number.isFinite(cantidadRecibida) || cantidadRecibida < 0) {
                return sendResponse(res, 400, "cantidadRecibida inválida");
            }

            const updatedRows = await this.service.updateReceivedQuantity(
                eventId,
                productoId,
                cantidadRecibida,
                rowPosition
            );

            return sendResponse(res, 200, "Cantidad recibida actualizada", { updatedRows });
        } catch (error) {
            console.error("Error in updateReceivedQuantity:", error);
            return sendResponse(res, 500, "Error al actualizar cantidad recibida");
        }
    }

    async confirmProductsReceived(req: AuthRequest, res: Response) {
        try {
            const eventId = Number(req.params.id);
            const userId = req.user?.id ?? 0;
            const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "ID de evento inválido");
            }
            if (!rawItems.length) {
                return sendResponse(res, 400, "Se requiere al menos un producto para confirmar");
            }

            const items: ConfirmReceivedItemInput[] = rawItems.map((it: any) => ({
                detalleId: it.detalleId ? Number(it.detalleId) : undefined,
                productoId: Number(it.productoId ?? it.producto_id),
                rowPosition:
                    it.rowPosition !== undefined
                        ? Number(it.rowPosition)
                        : it.row_position !== undefined
                        ? Number(it.row_position)
                        : undefined,
                cantidadRecibida: Math.max(0, Number(it.cantidadRecibida ?? it.cantidad_recibida ?? 0)),
                notaDescuento: Number(it.notaDescuento ?? it.nota_descuento ?? 0),
            }));

            const result = await this.service.confirmProductsReceived(eventId, items, userId);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }

            const msg =
                result.statusRecibido === 1
                    ? "Recepción registrada con nota de pérdida"
                    : "Recepción completa registrada con éxito";

            return sendResponse(res, 200, msg, result);
        } catch (error) {
            console.error("Error in confirmProductsReceived:", error);
            return sendResponse(res, 500, "Error al confirmar recepción de productos");
        }
    }

    async completeEvent(req: AuthRequest, res: Response) {
        try {
            const eventId = Number(req.params.id);
            const userId = req.user?.id ?? 0;

            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "ID de evento inválido");
            }

            const event = await this.service.completeEvent(eventId, userId);
            if (!event) {
                return sendResponse(res, 404, "Evento no encontrado");
            }

            return sendResponse(res, 200, "Evento completado y recibido con éxito", { event });
        } catch (error) {
            console.error("Error in completeEvent:", error);
            return sendResponse(res, 500, "Error al completar el evento");
        }
    }

    async passToLossNote(req: AuthRequest, res: Response) {
        try {
            const eventId = Number(req.params.id);
            const userId = req.user?.id ?? 0;

            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "ID de evento inválido");
            }

            const event = await this.service.passToLossNote(eventId, userId);
            if (!event) {
                return sendResponse(res, 404, "Evento no encontrado");
            }

            return sendResponse(res, 200, "Evento pasado con nota de pérdida", { event });
        } catch (error) {
            console.error("Error in passToLossNote:", error);
            return sendResponse(res, 500, "Error al marcar nota de pérdida");
        }
    }

    async saveRemissionSignature(req: AuthRequest, res: Response) {
        try {
            const eventId = Number(req.params.id);
            const userId = req.user?.id ?? 0;
            const firma = String(req.body?.firma ?? req.body?.signature ?? "");

            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "ID de evento inválido");
            }
            if (!firma) {
                return sendResponse(res, 400, "La firma es requerida");
            }

            const result = await this.service.saveRemissionSignature(eventId, firma, userId);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }

            return sendResponse(res, 200, "Firma de remisión guardada con éxito", {
                event: result.event,
                fileName: result.fileName,
            });
        } catch (error: any) {
            console.error("Error in saveRemissionSignature:", error);
            return sendResponse(
                res,
                400,
                error?.message || "Ocurrió un error al guardar la firma"
            );
        }
    }

    async getSignatureImage(req: AuthRequest, res: Response) {
        try {
            const filename = String(req.params.filename || "");
            const filePath = this.service.resolveSignatureFilePath(filename);
            if (!filePath) {
                return sendResponse(res, 404, "Firma no encontrada");
            }
            res.setHeader("Content-Type", "image/png");
            res.setHeader("Cache-Control", "private, max-age=3600");
            return res.sendFile(filePath);
        } catch (error) {
            console.error("Error in getSignatureImage:", error);
            return sendResponse(res, 500, "Error al cargar la firma");
        }
    }

    async getInternalComments(req: AuthRequest, res: Response) {
        try {
            const eventId = Number(req.params.id);
            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "ID de evento inválido");
            }

            const comments = await this.service.getInternalComments(eventId);
            return sendResponse(res, 200, "Comentarios internos obtenidos", {
                comments,
                currentUserId: req.user?.id ?? null,
            });
        } catch (error) {
            console.error("Error in getInternalComments:", error);
            return sendResponse(res, 500, "Error al obtener comentarios internos");
        }
    }

    async createInternalComment(req: AuthRequest, res: Response) {
        try {
            const eventId = Number(req.params.id);
            const userId = req.user?.id ?? 0;
            const comentario = String(req.body?.comentario ?? "").trim();

            if (!eventId || eventId <= 0) {
                return sendResponse(res, 400, "ID de evento inválido");
            }
            if (!comentario) {
                return sendResponse(res, 400, "El comentario es requerido");
            }
            if (comentario.length > 255) {
                return sendResponse(res, 400, "El comentario no puede exceder 255 caracteres");
            }

            const comment = await this.service.createInternalComment(eventId, userId, comentario);
            return sendResponse(res, 201, "Comentario guardado con éxito", { comment });
        } catch (error) {
            console.error("Error in createInternalComment:", error);
            return sendResponse(res, 500, "Error al guardar comentario");
        }
    }

    async updateInternalComment(req: AuthRequest, res: Response) {
        try {
            const commentId = Number(req.params.commentId);
            const userId = req.user?.id ?? 0;
            const comentario = String(req.body?.comentario ?? "").trim();

            if (!commentId || commentId <= 0) {
                return sendResponse(res, 400, "ID de comentario inválido");
            }
            if (!comentario) {
                return sendResponse(res, 400, "El comentario es requerido");
            }
            if (comentario.length > 255) {
                return sendResponse(res, 400, "El comentario no puede exceder 255 caracteres");
            }

            const result = await this.service.updateInternalComment(commentId, userId, comentario);
            if (result.forbidden) {
                return sendResponse(res, 403, "No autorizado para editar este comentario");
            }
            if (!result.updated) {
                return sendResponse(res, 404, "Comentario no encontrado");
            }

            return sendResponse(res, 200, "Comentario actualizado con éxito", {
                comment: result.comment,
            });
        } catch (error) {
            console.error("Error in updateInternalComment:", error);
            return sendResponse(res, 500, "Error al actualizar comentario");
        }
    }

    async deleteInternalComment(req: AuthRequest, res: Response) {
        try {
            const commentId = Number(req.params.commentId);
            const userId = req.user?.id ?? 0;

            if (!commentId || commentId <= 0) {
                return sendResponse(res, 400, "ID de comentario inválido");
            }

            const result = await this.service.deleteInternalComment(commentId, userId);
            if (result.forbidden) {
                return sendResponse(res, 403, "No autorizado para eliminar este comentario");
            }
            if (!result.deleted) {
                return sendResponse(res, 404, "Comentario no encontrado");
            }

            return sendResponse(res, 200, "Comentario eliminado con éxito");
        } catch (error) {
            console.error("Error in deleteInternalComment:", error);
            return sendResponse(res, 500, "Error al eliminar comentario");
        }
    }
}
