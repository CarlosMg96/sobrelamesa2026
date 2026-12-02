import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
    PublicEventInfo,
    PublicLogisticsItem,
    PublicLogisticsResponse,
    PublicPolicyItem,
    PublicQuoteItem,
    PublicQuoteResponse,
    PublicQuoteTotals,
    SignLogisticsPayload,
    SignQuotePayload,
    SignResult,
} from "../interfaces/public.interface";
import { PublicRepositoryInterface } from "../repository/public.repository.interface";

const LEGACY_SECRET_KEY = process.env.LEGACY_SECRET_KEY || "1To5!!2019*123";
const LEGACY_SECRET_IV = process.env.LEGACY_SECRET_IV || "11670059";

export const FIRMAS_DIR = path.resolve(process.cwd(), "uploads", "firmas");
export const FIRMAS_LOGISTICA_DIR = path.resolve(
    process.cwd(),
    "uploads",
    "firmas_logistica"
);

const EVENT_STATUS_LABELS: Record<number, string> = {
    1: "Cotizando",
    2: "Confirmado",
    3: "Cancelado",
    4: "Finalizado",
    5: "Autorizado",
};

function round2(value: number): number {
    return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

export class PublicService {
    constructor(private readonly publicRepo: PublicRepositoryInterface) {}

    /**
     * Descifra tokens legados generados con PHP openssl_encrypt('AES-256-CBC')
     */
    decryptLegacyToken(token: string): number | null {
        try {
            const keyHex = crypto
                .createHash("sha256")
                .update(LEGACY_SECRET_KEY)
                .digest("hex")
                .slice(0, 32);
            const ivHex = crypto
                .createHash("sha256")
                .update(LEGACY_SECRET_IV)
                .digest("hex")
                .slice(0, 16);

            const innerBase64 = Buffer.from(token, "base64").toString("utf8");
            if (!innerBase64) return null;

            const decipher = crypto.createDecipheriv(
                "aes-256-cbc",
                Buffer.from(keyHex, "utf8"),
                Buffer.from(ivHex, "utf8")
            );
            let decrypted = decipher.update(innerBase64, "base64", "utf8");
            decrypted += decipher.final("utf8");

            const trimmed = decrypted.trim();
            if (/^\d+$/.test(trimmed)) {
                return Number(trimmed);
            }
            return null;
        } catch {
            return null;
        }
    }

    /**
     * Resuelve el ID numérico de evento a partir de un token público:
     * 1) Numérico directo (^\d+$)
     * 2) Base64 directo cuyo resultado es numérico (ej. MTM0NzE= -> 13471)
     * 3) Descifrado AES-256-CBC legado (ej. bUhqQldFYjhrNXZ2MjV5elcwSDVnUT09 -> 13467)
     * 4) Búsqueda en evento.url_seguimiento en base de datos
     */
    async resolveEventId(rawToken: string): Promise<number | null> {
        let token = String(rawToken || "").trim();
        if (!token) return null;

        try {
            token = decodeURIComponent(token).trim();
        } catch {
            // Mantener token original si no es URI-encoded
        }

        // 1) Numérico puro
        if (/^\d+$/.test(token)) {
            const id = Number(token);
            return id > 0 ? id : null;
        }

        // 2) Base64 -> numérico puro
        try {
            const decoded = Buffer.from(token, "base64").toString("utf8").trim();
            if (/^\d+$/.test(decoded)) {
                const id = Number(decoded);
                if (id > 0) return id;
            }
        } catch {
            // Continuar con siguientes estrategias
        }

        // 3) AES-256-CBC legado
        const legacyDecrypted = this.decryptLegacyToken(token);
        if (legacyDecrypted && legacyDecrypted > 0) {
            return legacyDecrypted;
        }

        // 4) Fallback en BD por url_seguimiento
        const dbEventId = await this.publicRepo.findEventIdByTrackingToken(token);
        if (dbEventId && dbEventId > 0) {
            return dbEventId;
        }

        return null;
    }

    private mapEventInfo(row: any): PublicEventInfo {
        const id = Number(row.id);
        const estatus = Number(row.estatus_evento ?? row.estatus ?? 1);
        const firma = row.firma ? String(row.firma).trim() : null;
        const firmaLogistica = row.firma_logistica
            ? String(row.firma_logistica).trim()
            : null;
        const isQuoteSigned = Boolean(firma && firma !== "default.png");
        const isLogisticsSigned = Boolean(
            firmaLogistica && firmaLogistica !== "default.png"
        );

        return {
            id,
            folio: `00${id}`,
            estatus,
            estatus_label: EVENT_STATUS_LABELS[estatus] || "Cotizando",
            fecha_cotizacion: row.fecha_cotizacion
                ? String(row.fecha_cotizacion)
                : null,
            fecha_evento: row.fecha_evento ? String(row.fecha_evento) : null,
            hora_evento: row.hora_evento ? String(row.hora_evento) : null,
            fecha_entrega: row.fecha_entrega ? String(row.fecha_entrega) : null,
            hora_entrega: row.hora_entrega ? String(row.hora_entrega) : null,
            hora_entrega_fin: row.hora_entrega_fin
                ? String(row.hora_entrega_fin)
                : null,
            tipo_horario_entrega: row.tipo_horario_entrega
                ? String(row.tipo_horario_entrega)
                : null,
            fecha_recoleccion: row.fecha_recoleccion
                ? String(row.fecha_recoleccion)
                : null,
            hora_recoleccion: row.hora_recoleccion
                ? String(row.hora_recoleccion)
                : null,
            hora_recoleccion_fin: row.hora_recoleccion_fin
                ? String(row.hora_recoleccion_fin)
                : null,
            tipo_horario_recoleccion: row.tipo_horario_recoleccion
                ? String(row.tipo_horario_recoleccion)
                : null,
            domicilio_entrega: row.domicilio_entrega
                ? String(row.domicilio_entrega)
                : null,
            domicilio_recoleccion: row.domicilio_recoleccion
                ? String(row.domicilio_recoleccion)
                : null,
            no_personas:
                row.no_personas !== null && row.no_personas !== undefined
                    ? Number(row.no_personas)
                    : null,
            tipo_evento_nombre: row.tipo_evento_nombre
                ? String(row.tipo_evento_nombre)
                : null,
            cliente_nombre: row.full_name ? String(row.full_name) : null,
            empresa_nombre: row.empresa ? String(row.empresa) : null,
            cliente_telefono: row.num_tel ? String(row.num_tel) : null,
            cliente_email: row.cliente_email ? String(row.cliente_email) : null,
            agente_id: row.agente_id ? Number(row.agente_id) : null,
            solver_nombre: row.solver_nombre ? String(row.solver_nombre) : null,
            solver_email: row.solver_email ? String(row.solver_email) : null,
            firma,
            firma_url: isQuoteSigned
                ? `/api/public/signatures/firmas/${encodeURIComponent(firma!)}`
                : null,
            is_quote_signed: isQuoteSigned,
            firma_logistica: firmaLogistica,
            firma_logistica_url: isLogisticsSigned
                ? `/api/public/signatures/firmas_logistica/${encodeURIComponent(
                      firmaLogistica!
                  )}`
                : null,
            is_logistics_signed: isLogisticsSigned,
            status_firmas: row.status_firmas ? String(row.status_firmas) : null,
            accept_politicas: Number(row.accept_politicas || 0) === 1,
            correct_datos: Number(row.correct_datos || 0) === 1,
            deposito_enabled: Number(row.deposito ?? 1) === 1,
            descuento_evento: Number(row.descuento || 0),
            lavado_desinfeccion: Number(row.lavado_desinfeccion || 0),
            descuento_lavado: Number(row.descuento_lavado || 0),
            url_seguimiento: row.url_seguimiento
                ? String(row.url_seguimiento)
                : null,
        };
    }

    async getPublicQuote(token: string): Promise<PublicQuoteResponse | null> {
        const eventId = await this.resolveEventId(token);
        if (!eventId) return null;

        const [eventRow, productRows, sectionRows, policies] = await Promise.all([
            this.publicRepo.getEventHeaderById(eventId),
            this.publicRepo.getEventProductsById(eventId),
            this.publicRepo.getEventSectionsById(eventId),
            this.publicRepo.getActivePolicies(),
        ]);

        if (!eventRow) return null;

        const event = this.mapEventInfo(eventRow);

        let subtotal = 0;
        let subtotalSinDescuento = 0;
        let costoServicios = 0;
        let hasItemDiscounts = false;

        const productItems: PublicQuoteItem[] = [];
        for (const row of productRows) {
            const agregadoEn = String(row.agregado_en || "c");
            if (agregadoEn !== "c") {
                continue;
            }

            const cantidad = Number(row.cantidad || 0);
            const dias = Number(row.dias || 1);
            const precioRenta = Number(row.precio_renta || 0);
            const descuento = Number(row.descuento || 0);
            const precioReposicion = Number(row.precio_reposicion || 0);
            const categoria = row.name_category ? String(row.name_category) : null;

            if (descuento > 0) {
                hasItemDiscounts = true;
            }

            const rowGross = cantidad * precioRenta * dias;
            const rowSubtotal =
                descuento > 0
                    ? rowGross - rowGross * (descuento / 100)
                    : rowGross;
            const precioUnitarioFinal =
                descuento > 0
                    ? precioRenta * ((100 - descuento) / 100)
                    : precioRenta;

            subtotal += rowSubtotal;
            subtotalSinDescuento += rowGross;

            if (String(categoria || "").toUpperCase() === "SERVICIOS") {
                costoServicios += rowSubtotal;
            }

            productItems.push({
                tipo: 1,
                row_position: Number(row.row_position ?? 0),
                id: Number(row.id),
                producto_id: Number(row.producto_id),
                producto: String(row.producto || ""),
                imagen: row.imagen ? String(row.imagen) : null,
                medidas: row.medidas ? String(row.medidas) : null,
                categoria,
                cantidad,
                dias,
                descuento,
                precio_renta: round2(precioRenta),
                precio_unitario_final: round2(precioUnitarioFinal),
                precio_reposicion: round2(precioReposicion),
                subtotal: round2(rowSubtotal),
                agregado_en: agregadoEn,
            });
        }

        const sectionItems: PublicQuoteItem[] = sectionRows.map((row) => ({
            tipo: Number(row.type) === 3 ? 3 : 2,
            row_position: Number(row.row_position ?? 0),
            content_seccion: String(row.content_seccion || ""),
        }));

        const items = [...productItems, ...sectionItems].sort(
            (a, b) => a.row_position - b.row_position
        );

        // Cálculos financieros fieles al legacy view_cotizacion (index.blade.php)
        const precioSinIva = subtotal / 1.16;
        const iva = precioSinIva * 0.16;

        const depositoBase =
            costoServicios !== 0
                ? subtotalSinDescuento - costoServicios
                : subtotalSinDescuento;
        const deposito = event.deposito_enabled
            ? Math.max(0, depositoBase * 0.35)
            : 0;

        const descuentoPorcentaje = event.descuento_evento;
        const descuentoAplicado =
            descuentoPorcentaje > 0 ? subtotal * (descuentoPorcentaje / 100) : 0;

        const lavadoDesinfeccion = event.lavado_desinfeccion;
        const descuentoLavado = event.descuento_lavado;
        const lavadoTotal =
            lavadoDesinfeccion > 0
                ? lavadoDesinfeccion -
                  lavadoDesinfeccion * (descuentoLavado / 100)
                : 0;

        const total = subtotal - descuentoAplicado + lavadoTotal + deposito;

        const totals: PublicQuoteTotals = {
            subtotal: round2(subtotal),
            subtotal_sin_descuento: round2(subtotalSinDescuento),
            precio_sin_iva: round2(precioSinIva),
            iva: round2(iva),
            costo_servicios: round2(costoServicios),
            descuento_porcentaje: descuentoPorcentaje,
            descuento_aplicado: round2(descuentoAplicado),
            lavado_desinfeccion: round2(lavadoDesinfeccion),
            descuento_lavado: descuentoLavado,
            lavado_total: round2(lavadoTotal),
            deposito_enabled: event.deposito_enabled,
            deposito: round2(deposito),
            total: round2(total),
            has_item_discounts: hasItemDiscounts,
        };

        return {
            event,
            items,
            totals,
            policies,
        };
    }

    async getPublicLogistics(
        token: string
    ): Promise<PublicLogisticsResponse | null> {
        const eventId = await this.resolveEventId(token);
        if (!eventId) return null;

        const [eventRow, productRows, sectionRows, policies] = await Promise.all([
            this.publicRepo.getEventHeaderById(eventId),
            this.publicRepo.getEventProductsById(eventId),
            this.publicRepo.getEventSectionsById(eventId),
            this.publicRepo.getActivePolicies(),
        ]);

        if (!eventRow) return null;

        const event = this.mapEventInfo(eventRow);

        let totalPiezas = 0;
        const productItems: PublicLogisticsItem[] = [];

        for (const row of productRows) {
            const agregadoEn = String(row.agregado_en || "c");
            if (agregadoEn !== "c") {
                continue;
            }
            const cantidad = Number(row.cantidad || 0);
            totalPiezas += cantidad;

            productItems.push({
                tipo: 1,
                row_position: Number(row.row_position ?? 0),
                id: Number(row.id),
                producto_id: Number(row.producto_id),
                producto: String(row.producto || ""),
                imagen: row.imagen ? String(row.imagen) : null,
                medidas: row.medidas ? String(row.medidas) : null,
                categoria: row.name_category ? String(row.name_category) : null,
                cantidad,
                dias: Number(row.dias || 1),
                agregado_en: agregadoEn,
            });
        }

        const sectionItems: PublicLogisticsItem[] = sectionRows.map((row) => ({
            tipo: Number(row.type) === 3 ? 3 : 2,
            row_position: Number(row.row_position ?? 0),
            content_seccion: String(row.content_seccion || ""),
        }));

        const items = [...productItems, ...sectionItems].sort(
            (a, b) => a.row_position - b.row_position
        );

        return {
            event,
            items,
            total_piezas: totalPiezas,
            policies,
        };
    }

    async getPolicies(): Promise<PublicPolicyItem[]> {
        return this.publicRepo.getActivePolicies();
    }

    private saveSignaturePng(
        folder: "firmas" | "firmas_logistica",
        eventId: number,
        signatureBase64: string
    ): string {
        const cleaned = String(signatureBase64 || "")
            .trim()
            .replace(/^data:image\/[a-zA-Z+]+;base64,/, "");

        if (!cleaned) {
            throw new Error("La firma es requerida.");
        }

        const buffer = Buffer.from(cleaned, "base64");
        if (!buffer || buffer.length < 16) {
            throw new Error("La imagen de la firma no es válida.");
        }

        const targetDir = folder === "firmas" ? FIRMAS_DIR : FIRMAS_LOGISTICA_DIR;
        fs.mkdirSync(targetDir, { recursive: true });

        const filename = `${eventId}-${Math.floor(Date.now() / 1000)}.png`;
        const filePath = path.join(targetDir, filename);
        fs.writeFileSync(filePath, buffer);

        return filename;
    }

    async signQuote(
        token: string,
        payload: SignQuotePayload
    ): Promise<SignResult | null> {
        const eventId = await this.resolveEventId(token);
        if (!eventId) return null;

        const eventRow = await this.publicRepo.getEventHeaderById(eventId);
        if (!eventRow) return null;

        if (!payload.accept_politicas) {
            throw new Error(
                "Debes aceptar las políticas de Sobre La Mesa para firmar la cotización."
            );
        }

        const filename = this.saveSignaturePng(
            "firmas",
            eventId,
            payload.signatureBase64
        );

        const correctDatosFlag = payload.correct_datos === false ? 0 : 1;
        const acceptPoliticasFlag = 1;

        await this.publicRepo.updateQuoteSignature(
            eventId,
            filename,
            correctDatosFlag,
            acceptPoliticasFlag
        );

        await this.publicRepo.insertEventLog(
            eventId,
            "Firma de cotización",
            "Firmado por el cliente",
            JSON.stringify({
                evento_id: eventId,
                firma: filename,
                status_firmas: "Cotización Firmada",
                accept_politicas: acceptPoliticasFlag,
                correct_datos: correctDatosFlag,
            })
        );

        await this.publicRepo.insertQuoteSignedNotification(
            eventId,
            eventRow.agente_id ? Number(eventRow.agente_id) : null
        );

        return {
            evento_id: eventId,
            firma: filename,
            firma_url: `/api/public/signatures/firmas/${encodeURIComponent(
                filename
            )}`,
            status_firmas: "Cotización Firmada",
            accept_politicas: true,
            correct_datos: correctDatosFlag === 1,
        };
    }

    async signLogistics(
        token: string,
        payload: SignLogisticsPayload
    ): Promise<SignResult | null> {
        const eventId = await this.resolveEventId(token);
        if (!eventId) return null;

        const eventRow = await this.publicRepo.getEventHeaderById(eventId);
        if (!eventRow) return null;

        if (!payload.accept_politicas || !payload.correct_datos) {
            throw new Error(
                "Debes confirmar que tus datos son correctos y aceptar las políticas para continuar."
            );
        }

        let filename: string | null = null;
        let statusFirmas = "Logística Aceptada";
        let accion = "Aceptación de Orden Logistica";
        let creadoPor = "Aceptado por el cliente";

        if (!payload.acceptOnly) {
            if (!payload.signatureBase64) {
                throw new Error("La firma es requerida para firmar la orden logística.");
            }
            filename = this.saveSignaturePng(
                "firmas_logistica",
                eventId,
                payload.signatureBase64
            );
            statusFirmas = "Logística Firmada";
            accion = "Firma de Orden Logistica";
            creadoPor = "Firmado por el cliente";
        }

        await this.publicRepo.updateLogisticsSignature(
            eventId,
            filename,
            statusFirmas,
            1,
            1
        );

        await this.publicRepo.insertEventLog(
            eventId,
            accion,
            creadoPor,
            JSON.stringify({
                evento_id: eventId,
                firma_logistica: filename,
                status_firmas: statusFirmas,
                accept_politicas: 1,
                correct_datos: 1,
            })
        );

        return {
            evento_id: eventId,
            firma: filename,
            firma_url: filename
                ? `/api/public/signatures/firmas_logistica/${encodeURIComponent(
                      filename
                  )}`
                : null,
            status_firmas: statusFirmas,
            accept_politicas: true,
            correct_datos: true,
        };
    }

    resolveSignatureFile(
        folder: string,
        rawFilename: string
    ): { localPath: string | null; legacyUrl: string } | null {
        if (folder !== "firmas" && folder !== "firmas_logistica") {
            return null;
        }
        const safeName = path.basename(String(rawFilename || "").trim());
        if (
            !safeName ||
            safeName !== String(rawFilename || "").trim() ||
            safeName.includes("..")
        ) {
            return null;
        }

        const baseDir = folder === "firmas" ? FIRMAS_DIR : FIRMAS_LOGISTICA_DIR;
        const localPath = path.join(baseDir, safeName);
        const legacyUrl = `https://sobre-la-mesa.com/images/${folder}/${encodeURIComponent(
            safeName
        )}`;

        if (fs.existsSync(localPath)) {
            return { localPath, legacyUrl };
        }
        return { localPath: null, legacyUrl };
    }
}
