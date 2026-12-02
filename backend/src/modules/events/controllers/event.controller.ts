import { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { RowDataPacket } from "mysql2";
import { db } from "../../../config/database";
import { EventService } from "../services/event.service";
import { sendResponse } from "../../../core/response";
import { Event } from "../interfaces/event";
import { buildEventReportHtml, renderHtmlToPdfBuffer, PdfReportMode } from "../utils/eventPdfGenerator";
import { generateNativeEventPdfBuffer } from "../utils/nativePdfRenderer";
import { COMPROBANTES_DIR } from "../respository/event.repository.mysql";

export class EventController {
    constructor(private readonly service: EventService) { }

    async getListEvents(req: Request, res: Response) {
        const {
            pageNumber,
            pageLength,
            search,
            filterSolver,
            filterStatus,
            filterInventory,
            filterDate,
            filterPayment,
            filterPaymentType,
            logisticsStatus,
            orderBy,
            byAuthorizing
        } = req.query;

        const params = {
            pageNumber: Number(pageNumber) || 1,
            pageLength: Number(pageLength) || 10,
            search: typeof search === 'string' ? search : undefined,
            filterSolver: filterSolver ? String(filterSolver) : undefined,
            filterStatus: filterStatus !== undefined ? String(filterStatus) : undefined,
            filterInventory: typeof filterInventory === 'string' ? filterInventory : undefined,
            filterDate: typeof filterDate === 'string' ? filterDate : undefined,
            filterPayment: typeof filterPayment === 'string' ? filterPayment : undefined,
            filterPaymentType: typeof filterPaymentType === 'string' ? filterPaymentType : undefined,
            logisticsStatus: logisticsStatus ? String(logisticsStatus) : undefined,
            orderBy: orderBy !== undefined ? String(orderBy) : undefined,
            byAuthorizing: byAuthorizing === 'true' || byAuthorizing === '1'
        };

        const result = await this.service.getListEvents(params);
        return sendResponse(res, 200, "Events list", result);
    }

    async getSolvers(req: Request, res: Response) {
        const solvers = await this.service.getSolvers();
        return sendResponse(res, 200, "Solvers list", solvers);
    }

    async getEventById(req: Request, res: Response) {
        const { id } = req.params;
        if (!id) {
            return sendResponse(res, 400, "Missing query parameters");
        }
        const full = req.query.full !== 'false';
        if (full) {
            const result = await this.service.getEventDetail(Number(id));
            if (!result) {
                return sendResponse(res, 404, "Event not found");
            }
            return sendResponse(res, 200, "Event detail", result);
        }
        const result = await this.service.getEventById(Number(id));
        return sendResponse(res, 200, "Event", result);
    }

    async getCatalogs(req: Request, res: Response) {
        try {
            const catalogs = await this.service.getCatalogs();
            return sendResponse(res, 200, "Catalogs retrieved successfully", catalogs);
        } catch (error) {
            console.error("Error in getCatalogs:", error);
            return sendResponse(res, 500, "Error retrieving catalogs", error);
        }
    }

    async createQuickClient(req: Request, res: Response) {
        try {
            const { full_name, num_tel, email, direccion, empresa_id, tipo_cliente, rfc, agente_id } = req.body || {};
            if (!full_name || !String(full_name).trim()) {
                return sendResponse(res, 400, "El nombre completo del cliente es obligatorio");
            }
            const client = await this.service.createQuickClient({
                full_name: String(full_name).trim(),
                num_tel: num_tel ? String(num_tel).trim() : '',
                email: email ? String(email).trim() : '',
                direccion: direccion ? String(direccion).trim() : '',
                empresa_id: empresa_id ? Number(empresa_id) : 1,
                tipo_cliente: tipo_cliente ? Number(tipo_cliente) : 1,
                rfc: rfc ? String(rfc).trim().toUpperCase() : '',
                agente_id: agente_id ? Number(agente_id) : null
            });
            return sendResponse(res, 200, "Cliente registrado correctamente", client);
        } catch (error) {
            console.error("Error in createQuickClient:", error);
            return sendResponse(res, 500, "Error al registrar el cliente", error);
        }
    }

    async createQuickCompany(req: Request, res: Response) {
        try {
            const {
                empresa,
                clave,
                agente_id,
                rfc,
                numero_empresa,
                direccion_empresa,
                descuento_empresa,
                forma_pago_autorizada,
                tipo_empresa,
                notas
            } = req.body || {};

            if (!empresa || !String(empresa).trim()) {
                return sendResponse(res, 400, "El nombre de la empresa es obligatorio");
            }

            const company = await this.service.createQuickCompany({
                empresa: String(empresa).trim(),
                clave: clave ? String(clave).trim() : '',
                agente_id: agente_id ? Number(agente_id) : null,
                rfc: rfc ? String(rfc).trim().toUpperCase() : '',
                numero_empresa: numero_empresa ? String(numero_empresa).trim() : '',
                direccion_empresa: direccion_empresa ? String(direccion_empresa).trim() : '',
                descuento_empresa: descuento_empresa !== undefined ? Number(descuento_empresa) || 0 : 0,
                forma_pago_autorizada: forma_pago_autorizada ? Number(forma_pago_autorizada) : 1,
                tipo_empresa: tipo_empresa ? Number(tipo_empresa) : 1,
                notas: notas ? String(notas).trim() : ''
            });
            return sendResponse(res, 200, "Empresa registrada correctamente", company);
        } catch (error) {
            console.error("Error in createQuickCompany:", error);
            return sendResponse(res, 500, "Error al registrar la empresa", error);
        }
    }

    async createQuickPlace(req: Request, res: Response) {
        try {
            const { nombre, direccion } = req.body || {};
            if (!nombre || !String(nombre).trim() || !direccion || !String(direccion).trim()) {
                return sendResponse(res, 400, "El nombre y la dirección del lugar son obligatorios");
            }
            const place = await this.service.createQuickPlace({
                nombre: String(nombre).trim(),
                direccion: String(direccion).trim()
            });
            return sendResponse(res, 200, "Domicilio registrado correctamente", place);
        } catch (error) {
            console.error("Error in createQuickPlace:", error);
            return sendResponse(res, 500, "Error al registrar el domicilio", error);
        }
    }

    async saveQuote(req: Request, res: Response) {
        try {
            const user = (req as any).user;
            const dto = req.body;
            if (!dto.fecha_cotizacion || !dto.cliente_id || !dto.agente_id || !dto.fecha_evento) {
                return sendResponse(res, 400, "Campos obligatorios faltantes: fecha_cotizacion, cliente_id, agente_id, fecha_evento");
            }
            const result = await this.service.saveOrUpdateQuote(dto, user?.id, user?.name);
            return sendResponse(res, 200, result.message, result);
        } catch (error) {
            console.error("Error in saveQuote:", error);
            return sendResponse(res, 500, "Error saving quote", error);
        }
    }


    async createEvent(req: Request, res: Response) {
        const { fecha_cotizacion, cliente_id, agente_id, estatus, tipo_venta, tipo_evento, no_personas, deposito, fecha_evento, hora_evento, fecha_entrega, hora_entrega, fecha_recoleccion, hora_recoleccion, tipo_pago, domicilio_entrega, domicilio_recoleccion, descuento } = req.body;
        console.log(req.body);
        // if (!fecha_cotizacion || !cliente_id || !agente_id || !estatus || !tipo_venta || !tipo_evento || !no_personas || !deposito || !fecha_evento || !hora_evento || !fecha_entrega || !hora_entrega || !fecha_recoleccion || !hora_recoleccion || !tipo_pago || !domicilio_entrega || !domicilio_recoleccion || !descuento) {
        //     return sendResponse(res, 400, "Missing query parameters");
        // }

        try {
            const eventToCreate: Event = {
                fecha_cotizacion,
                cliente_id,
                agente_id,
                estatus,
                tipo_venta,
                tipo_evento,
                no_personas,
                deposito,
                fecha_evento,
                hora_evento,
                fecha_entrega,
                hora_entrega,
                fecha_recoleccion,
                hora_recoleccion,
                tipo_pago,
                domicilio_entrega,
                domicilio_recoleccion,
                descuento,
            };

            const result = await this.service.createEvent([eventToCreate]);
            if (!result) {
                return sendResponse(res, 400, "Error in createEvent");
            }
            return sendResponse(res, 200, "Event created", result);
        } catch (error) {
            console.error('Error in createEvent', error)
            return sendResponse(res, 400, "Error in createEvent", error);
        }
    }

    async updateEvent(req: Request, res: Response) {
        const { data } = req.body;
        if (!data) {
            return sendResponse(res, 400, "Missing query parameters");
        }
        const result = await this.service.updateEvent(data);
        return sendResponse(res, 200, "Event updated", result);
    }

    async deleteEvent(req: Request, res: Response) {
        const { id } = req.params;
        if (!id) {
            return sendResponse(res, 400, "Missing query parameters");
        }
        const result = await this.service.deleteEvent(Number(id));
        return sendResponse(res, 200, "Event deleted", result);
    }

    async getCalendarEvents(req: Request, res: Response) {
        try {
            const startDate = (req.query.startDate || req.query.f_inicio || req.body?.f_inicio) as string;
            const endDate = (req.query.endDate || req.query.f_fin || req.body?.f_fin) as string;
            const filterByDate = (req.query.filterByDate || req.query.filter_by_start_or_end_date || req.body?.filter_by_start_or_end_date || 'event_date') as string;

            if (!startDate || !endDate) {
                return sendResponse(res, 400, "startDate and endDate are required");
            }

            const events = await this.service.getCalendarEvents(startDate, endDate, filterByDate);
            return sendResponse(res, 200, "Calendar events retrieved successfully", events);
        } catch (error) {
            console.error("Error in getCalendarEvents:", error);
            return sendResponse(res, 500, "Error fetching calendar events", error);
        }
    }

    async addComment(req: Request, res: Response) {
        try {
            const evento_id = req.body?.evento_id ?? req.body?.eventoId;
            const rawComentario = req.body?.comentario ?? req.body?.comment;
            const comentario = typeof rawComentario === 'string' ? rawComentario.trim() : '';
            const user = (req as any).user;

            if (!evento_id || !comentario) {
                return sendResponse(res, 400, "El ID del evento y el comentario son obligatorios");
            }

            const userName = req.body?.user_name || user?.name || user?.username || '';

            const result = await this.service.addComment(
                Number(evento_id),
                comentario,
                user?.id || 0,
                userName
            );
            return sendResponse(res, 200, "Comentario guardado correctamente", result);
        } catch (error) {
            console.error("Error in addComment:", error);
            return sendResponse(res, 500, "Error adding comment", error);
        }
    }

    async authorizeStockProduct(req: Request, res: Response) {
        try {
            const { password } = req.body;
            if (!password) {
                return sendResponse(res, 400, "Contraseña requerida", { authorized: false });
            }
            const result = await this.service.authorizeStockProduct(String(password));
            return sendResponse(res, 200, result.message, result);
        } catch (error) {
            console.error("Error in authorizeStockProduct:", error);
            return sendResponse(res, 500, "Error validating authorization password", error);
        }
    }

    async generateEventPdf(req: Request, res: Response, mode: PdfReportMode = 'con-iva') {
        try {
            const id = Number(req.params.id || req.body?.evento_id_reporte);
            if (!id) {
                return res.status(400).send("ID de evento requerido");
            }

            const detail = await this.service.getEventDetail(id);
            if (!detail || !detail.event) {
                return res.status(404).send("Cotización no encontrada");
            }

            let activePolicies: string[] = [];
            if (mode === 'con-iva' || mode === 'sin-iva') {
                try {
                    const [polRows] = await db.query<RowDataPacket[]>(
                        `SELECT politicas FROM politicas WHERE status = 1 ORDER BY row_order ASC, id ASC`
                    );
                    activePolicies = (polRows || [])
                        .map((r) => String(r.politicas || '').trim())
                        .filter(Boolean);
                } catch {
                    activePolicies = [];
                }
            }

            const { html, filename } = buildEventReportHtml(detail, mode, undefined, activePolicies);

            if (req.query.format !== 'html') {
                let pdfBuffer = await renderHtmlToPdfBuffer(html);
                if (!pdfBuffer) {
                    pdfBuffer = await generateNativeEventPdfBuffer(detail, mode);
                }
                if (pdfBuffer) {
                    res.setHeader("Content-Type", "application/pdf");
                    res.setHeader("Content-Disposition", `inline; filename="${filename}.pdf"`);
                    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
                    return res.status(200).send(pdfBuffer);
                }
            }

            res.setHeader("Content-Type", "text/html; charset=utf-8");
            return res.status(200).send(html);
        } catch (error) {
            console.error("Error in generateEventPdf:", error);
            return res.status(500).send("Error al generar el PDF del evento");
        }
    }

    private getUserContext(req: Request): { id: number; name: string } {
        const user = (req as any).user || {};
        return {
            id: Number(user.id) || 0,
            name: String(user.name || user.email || 'Sistema')
        };
    }

    async deleteComment(req: Request, res: Response) {
        try {
            const commentId = Number(req.params.commentId || req.body?.comment_id || req.body?.id);
            if (!commentId) {
                return sendResponse(res, 400, "ID de comentario requerido");
            }
            const deleted = await this.service.deleteComment(commentId);
            if (!deleted) {
                return sendResponse(res, 404, "Comentario no encontrado");
            }
            return sendResponse(res, 200, "Comentario eliminado correctamente", { deleted: true, id: commentId });
        } catch (error) {
            console.error("Error in deleteComment:", error);
            return sendResponse(res, 500, "Error al eliminar el comentario", error);
        }
    }

    async authorizeEvent(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.evento_id);
            if (!eventId) {
                return sendResponse(res, 400, "ID de evento requerido");
            }
            const { name } = this.getUserContext(req);
            const result = await this.service.authorizeEvent(eventId, name);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }
            return sendResponse(res, 200, "Estado de autorización actualizado con éxito", result);
        } catch (error) {
            console.error("Error in authorizeEvent:", error);
            return sendResponse(res, 500, "Error al autorizar el evento", error);
        }
    }

    async confirmEvent(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.evento_id);
            if (!eventId) {
                return sendResponse(res, 400, "ID de evento requerido");
            }
            const { name } = this.getUserContext(req);
            const result = await this.service.confirmEvent(eventId, name);
            if (!result.ok) {
                const statusCode = result.error === 'not_found' ? 404 : 400;
                return sendResponse(res, statusCode, result.message, { error: result.error });
            }
            return sendResponse(res, 200, result.message, result.event);
        } catch (error) {
            console.error("Error in confirmEvent:", error);
            return sendResponse(res, 500, "Error al confirmar el evento", error);
        }
    }

    async cancelEvent(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.evento_id);
            if (!eventId) {
                return sendResponse(res, 400, "ID de evento requerido");
            }
            const { name } = this.getUserContext(req);
            const result = await this.service.cancelEvent(eventId, name);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }
            return sendResponse(res, 200, "Evento cancelado correctamente", result);
        } catch (error) {
            console.error("Error in cancelEvent:", error);
            return sendResponse(res, 500, "Error al cancelar el evento", error);
        }
    }

    async uncancelEvent(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.evento_id);
            if (!eventId) {
                return sendResponse(res, 400, "ID de evento requerido");
            }
            const { name } = this.getUserContext(req);
            const result = await this.service.uncancelEvent(eventId, name);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }
            return sendResponse(res, 200, "Cotización restaurada correctamente", result);
        } catch (error) {
            console.error("Error in uncancelEvent:", error);
            return sendResponse(res, 500, "Error al restaurar la cotización", error);
        }
    }

    async duplicateEvent(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.evento_id);
            if (!eventId) {
                return sendResponse(res, 400, "ID de evento requerido");
            }
            const { name } = this.getUserContext(req);
            const result = await this.service.duplicateEvent(eventId, name);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }
            return sendResponse(res, 200, "Evento duplicado correctamente", result);
        } catch (error) {
            console.error("Error in duplicateEvent:", error);
            return sendResponse(res, 500, "Error al duplicar el evento", error);
        }
    }

    async completeEvent(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.eID || req.body?.evento_id);
            if (!eventId) {
                return sendResponse(res, 400, "ID de evento requerido");
            }
            const { name } = this.getUserContext(req);
            const result = await this.service.completeEvent(eventId, name);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }
            return sendResponse(res, 200, "Evento finalizado correctamente", result);
        } catch (error) {
            console.error("Error in completeEvent:", error);
            return sendResponse(res, 500, "Error al finalizar el evento", error);
        }
    }

    async changeDeliveryStatus(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.eid || req.body?.evento_id);
            const status = Number(req.body?.status ?? req.body?.status_entrega);
            if (!eventId || Number.isNaN(status)) {
                return sendResponse(res, 400, "ID de evento y estado de entrega requeridos");
            }
            const { name } = this.getUserContext(req);
            const result = await this.service.changeDeliveryStatus(eventId, status, name);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }
            return sendResponse(res, 200, "Estado de logística actualizado con éxito", result);
        } catch (error) {
            console.error("Error in changeDeliveryStatus:", error);
            return sendResponse(res, 500, "Error al actualizar el estado de logística", error);
        }
    }

    async getLossNote(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.query?.eid || req.body?.evento_id);
            if (!eventId) {
                return sendResponse(res, 400, "ID de evento requerido");
            }
            const result = await this.service.getLossNote(eventId);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }
            return sendResponse(res, 200, "Nota de pérdida obtenida correctamente", result);
        } catch (error) {
            console.error("Error in getLossNote:", error);
            return sendResponse(res, 500, "Error al obtener la nota de pérdida", error);
        }
    }

    async updateQuantityReceived(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.evento_id);
            const productoId = Number(req.body?.producto_id);
            const detalleId = req.body?.detalle_id ? Number(req.body.detalle_id) : undefined;
            const cantidadRecibida = Number(req.body?.cantidad_recibida);

            if (!eventId || (!productoId && !detalleId) || Number.isNaN(cantidadRecibida) || cantidadRecibida < 0) {
                return sendResponse(res, 400, "Parámetros inválidos para actualizar cantidad recibida");
            }
            const result = await this.service.updateQuantityReceived(eventId, productoId, cantidadRecibida, detalleId);
            return sendResponse(res, 200, "Cantidad recibida actualizada correctamente", result);
        } catch (error) {
            console.error("Error in updateQuantityReceived:", error);
            return sendResponse(res, 500, "Error al actualizar cantidad recibida", error);
        }
    }

    async getEventPayments(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.query?.evento_id);
            if (!eventId) {
                return sendResponse(res, 400, "ID de evento requerido");
            }
            const result = await this.service.getEventPayments(eventId);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }
            return sendResponse(res, 200, "Detalles de pago obtenidos correctamente", result);
        } catch (error) {
            console.error("Error in getEventPayments:", error);
            return sendResponse(res, 500, "Error al obtener los detalles de pago", error);
        }
    }

    async changePaymentStatus(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.evento_id);
            if (!eventId || !req.body?.opc) {
                return sendResponse(res, 400, "ID de evento y opción de pago (opc) son requeridos");
            }
            const { id, name } = this.getUserContext(req);
            const result = await this.service.changePaymentStatus(eventId, req.body, id, name);
            return sendResponse(res, 200, result.message, result);
        } catch (error: any) {
            console.error("Error in changePaymentStatus:", error);
            return sendResponse(res, 400, error?.message || "Error al procesar el movimiento de pago");
        }
    }

    async updatePaymentConfig(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.evento_id);
            const tipoPago = Number(req.body?.tipo_pago);
            const deposito = Number(req.body?.deposito);
            if (!eventId || Number.isNaN(tipoPago) || Number.isNaN(deposito)) {
                return sendResponse(res, 400, "Parámetros inválidos para configuración de pago");
            }
            const { name } = this.getUserContext(req);
            const result = await this.service.updatePaymentConfig(eventId, { tipo_pago: tipoPago, deposito }, name);
            if (!result) {
                return sendResponse(res, 404, "Evento no encontrado");
            }
            return sendResponse(res, 200, "Configuración de pago actualizada correctamente", result);
        } catch (error) {
            console.error("Error in updatePaymentConfig:", error);
            return sendResponse(res, 500, "Error al actualizar configuración de pago", error);
        }
    }

    async addPayment(req: Request, res: Response) {
        try {
            const eventId = Number(req.params.id || req.body?.evento_id);
            if (!eventId) {
                return sendResponse(res, 400, "ID de evento requerido");
            }
            const { id } = this.getUserContext(req);
            const result = await this.service.addPayment({ ...req.body, evento_id: eventId }, id);
            return sendResponse(res, 200, "Pago registrado correctamente", result);
        } catch (error) {
            console.error("Error in addPayment:", error);
            return sendResponse(res, 500, "Error al registrar el pago", error);
        }
    }

    async deleteIncome(req: Request, res: Response) {
        try {
            const ingresoId = Number(req.params.ingresoId || req.body?.folio);
            if (!ingresoId) {
                return sendResponse(res, 400, "Folio del ingreso requerido");
            }
            const { id } = this.getUserContext(req);
            const result = await this.service.deleteIncome(ingresoId, id);
            if (!result.ok) {
                return sendResponse(res, 400, result.message, result.ingreso || null);
            }
            return sendResponse(res, 200, result.message, result.ingreso);
        } catch (error) {
            console.error("Error in deleteIncome:", error);
            return sendResponse(res, 500, "Error al eliminar el ingreso", error);
        }
    }

    async getPaymentEvidence(req: Request, res: Response) {
        try {
            const rawName = String(req.params.filename || '');
            const safeName = path.basename(rawName);
            if (!safeName || safeName !== rawName) {
                return res.status(400).send("Nombre de archivo inválido");
            }
            const filePath = path.join(COMPROBANTES_DIR, safeName);
            if (!fs.existsSync(filePath)) {
                return res.status(404).send("Comprobante no encontrado");
            }
            return res.sendFile(filePath);
        } catch (error) {
            console.error("Error in getPaymentEvidence:", error);
            return res.status(500).send("Error al obtener comprobante");
        }
    }

}