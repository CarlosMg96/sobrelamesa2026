import { Request, Response } from "express";
import { sendResponse } from "../../../core/response";
import { PublicService } from "../services/public.service";

export class PublicController {
    constructor(private readonly publicService: PublicService) {}

    async getQuote(req: Request, res: Response) {
        try {
            const token = String(req.params.token || "");
            const quote = await this.publicService.getPublicQuote(token);
            if (!quote) {
                return sendResponse(
                    res,
                    404,
                    "No se encontró la cotización solicitada."
                );
            }
            return sendResponse(res, 200, "Cotización obtenida correctamente", quote);
        } catch (error) {
            console.error("Error in PublicController.getQuote:", error);
            return sendResponse(
                res,
                500,
                "Ocurrió un error al cargar la cotización."
            );
        }
    }

    async signQuote(req: Request, res: Response) {
        try {
            const token = String(req.params.token || "");
            const body = req.body || {};
            const signatureBase64 = String(
                body.signatureBase64 || body.firma || ""
            );
            const acceptPoliticas =
                body.accept_politicas === true ||
                body.accept_politicas === 1 ||
                body.accept_politicas === "1" ||
                body.accept_politicas === "true";
            const correctDatos =
                body.correct_datos === undefined
                    ? true
                    : body.correct_datos === true ||
                      body.correct_datos === 1 ||
                      body.correct_datos === "1" ||
                      body.correct_datos === "true";

            const result = await this.publicService.signQuote(token, {
                signatureBase64,
                accept_politicas: acceptPoliticas,
                correct_datos: correctDatos,
            });

            if (!result) {
                return sendResponse(
                    res,
                    404,
                    "No se encontró la cotización solicitada."
                );
            }

            return sendResponse(
                res,
                200,
                "Cotización firmada con éxito.",
                result
            );
        } catch (error: any) {
            const message =
                error?.message || "Ocurrió un error al firmar la cotización.";
            const isValidation =
                message.includes("requerida") ||
                message.includes("políticas") ||
                message.includes("válida");
            return sendResponse(res, isValidation ? 400 : 500, message);
        }
    }

    async getLogistics(req: Request, res: Response) {
        try {
            const token = String(req.params.token || "");
            const logistics = await this.publicService.getPublicLogistics(token);
            if (!logistics) {
                return sendResponse(
                    res,
                    404,
                    "No se encontró la orden logística solicitada."
                );
            }
            return sendResponse(
                res,
                200,
                "Orden logística obtenida correctamente",
                logistics
            );
        } catch (error) {
            console.error("Error in PublicController.getLogistics:", error);
            return sendResponse(
                res,
                500,
                "Ocurrió un error al cargar la orden logística."
            );
        }
    }

    async signLogistics(req: Request, res: Response) {
        try {
            const token = String(req.params.token || "");
            const body = req.body || {};
            const signatureBase64 = body.signatureBase64 || body.firma || "";
            const acceptPoliticas =
                body.accept_politicas === true ||
                body.accept_politicas === 1 ||
                body.accept_politicas === "1" ||
                body.accept_politicas === "true";
            const correctDatos =
                body.correct_datos === true ||
                body.correct_datos === 1 ||
                body.correct_datos === "1" ||
                body.correct_datos === "true";
            const acceptOnly = Boolean(body.acceptOnly);

            const result = await this.publicService.signLogistics(token, {
                signatureBase64: signatureBase64 ? String(signatureBase64) : undefined,
                accept_politicas: acceptPoliticas,
                correct_datos: correctDatos,
                acceptOnly,
            });

            if (!result) {
                return sendResponse(
                    res,
                    404,
                    "No se encontró la orden logística solicitada."
                );
            }

            return sendResponse(
                res,
                200,
                acceptOnly
                    ? "Orden logística aceptada con éxito."
                    : "Orden logística firmada con éxito.",
                result
            );
        } catch (error: any) {
            const message =
                error?.message || "Ocurrió un error al firmar la orden logística.";
            const isValidation =
                message.includes("requerida") ||
                message.includes("confirmar") ||
                message.includes("válida");
            return sendResponse(res, isValidation ? 400 : 500, message);
        }
    }

    async getPolicies(_req: Request, res: Response) {
        try {
            const policies = await this.publicService.getPolicies();
            return sendResponse(
                res,
                200,
                "Políticas obtenidas correctamente",
                policies
            );
        } catch (error) {
            console.error("Error in PublicController.getPolicies:", error);
            return sendResponse(
                res,
                500,
                "Ocurrió un error al obtener las políticas."
            );
        }
    }

    async getSignature(req: Request, res: Response) {
        try {
            const folder = String(req.params.folder || "");
            const filename = String(req.params.filename || "");
            const resolved = this.publicService.resolveSignatureFile(
                folder,
                filename
            );
            if (!resolved) {
                return sendResponse(res, 400, "Ruta de firma inválida.");
            }
            if (resolved.localPath) {
                return res.sendFile(resolved.localPath);
            }
            return res.redirect(resolved.legacyUrl);
        } catch (error) {
            console.error("Error in PublicController.getSignature:", error);
            return sendResponse(res, 500, "Error al obtener la firma.");
        }
    }
}
