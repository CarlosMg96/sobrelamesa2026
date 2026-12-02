import { RowDataPacket } from "mysql2";
import { db } from "../../../config/database";
import { PublicPolicyItem } from "../interfaces/public.interface";
import { PublicRepositoryInterface } from "./public.repository.interface";

export class PublicRepositoryMySQL implements PublicRepositoryInterface {
    async findEventIdByTrackingToken(token: string): Promise<number | null> {
        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT id
             FROM evento
             WHERE url_seguimiento LIKE ? OR url_seguimiento LIKE ?
             ORDER BY id DESC
             LIMIT 1`,
            [`%/${token}`, `%${token}`]
        );
        if (!rows || rows.length === 0) {
            return null;
        }
        return Number(rows[0].id);
    }

    async getEventHeaderById(eventId: number): Promise<any | null> {
        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT
                e.*,
                e.estatus AS estatus_evento,
                c.full_name,
                c.num_tel,
                c.email AS cliente_email,
                emp.empresa,
                te.evento AS tipo_evento_nombre,
                u.name AS solver_nombre,
                u.email AS solver_email
             FROM evento e
             LEFT JOIN persona_fisica c ON c.id = e.cliente_id
             LEFT JOIN empresas emp ON emp.id = c.empresa_id
             LEFT JOIN tipo_evento te ON te.id = e.tipo_evento
             LEFT JOIN users u ON u.id = e.agente_id
             WHERE e.id = ?
             LIMIT 1`,
            [eventId]
        );
        if (!rows || rows.length === 0) {
            return null;
        }
        return rows[0];
    }

    async getEventProductsById(eventId: number): Promise<any[]> {
        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT
                de.id,
                de.producto_id,
                de.cantidad,
                de.evento_id,
                de.descuento,
                de.dias,
                de.row_position,
                de.agregado_en,
                de.precio_producto AS precio_renta,
                de.precio_reposicion,
                p.producto,
                p.imagen,
                p.medidas,
                cp.categoria AS name_category
             FROM detalle_evento de
             INNER JOIN producto p ON p.id = de.producto_id
             LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
             WHERE de.evento_id = ?
             ORDER BY de.row_position ASC, de.id ASC`,
            [eventId]
        );
        return rows || [];
    }

    async getEventSectionsById(eventId: number): Promise<any[]> {
        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT
                id,
                content_seccion,
                row_position,
                type
             FROM detalle_evento_content
             WHERE evento_id = ?
             ORDER BY row_position ASC, id ASC`,
            [eventId]
        );
        return rows || [];
    }

    async getActivePolicies(): Promise<PublicPolicyItem[]> {
        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT
                id,
                politicas,
                type_politicas,
                row_order,
                status,
                updated_at
             FROM politicas
             WHERE status = 1
             ORDER BY row_order ASC, id ASC`
        );
        return (rows || []).map((row) => ({
            id: Number(row.id),
            politicas: String(row.politicas ?? ""),
            type_politicas: String(row.type_politicas ?? "Descripcion"),
            row_order: Number(row.row_order ?? 0),
            status: Number(row.status ?? 1),
            updated_at: row.updated_at ? String(row.updated_at) : null,
        }));
    }

    async updateQuoteSignature(
        eventId: number,
        filename: string,
        correctDatos: number,
        acceptPoliticas: number
    ): Promise<void> {
        await db.query(
            `UPDATE evento
             SET firma = ?,
                 status_firmas = 'Cotización Firmada',
                 accept_politicas = ?,
                 correct_datos = ?,
                 updated_at = NOW()
             WHERE id = ?`,
            [filename, acceptPoliticas, correctDatos, eventId]
        );
    }

    async updateLogisticsSignature(
        eventId: number,
        filename: string | null,
        statusFirmas: string,
        correctDatos: number,
        acceptPoliticas: number
    ): Promise<void> {
        if (filename) {
            await db.query(
                `UPDATE evento
                 SET firma_logistica = ?,
                     status_firmas = ?,
                     accept_politicas = ?,
                     correct_datos = ?,
                     updated_at = NOW()
                 WHERE id = ?`,
                [filename, statusFirmas, acceptPoliticas, correctDatos, eventId]
            );
        } else {
            await db.query(
                `UPDATE evento
                 SET status_firmas = ?,
                     accept_politicas = ?,
                     correct_datos = ?,
                     updated_at = NOW()
                 WHERE id = ?`,
                [statusFirmas, acceptPoliticas, correctDatos, eventId]
            );
        }
    }

    async insertEventLog(
        eventId: number,
        accion: string,
        creadoPor: string,
        descripcion: string
    ): Promise<void> {
        await db.query(
            `INSERT INTO evento_logs (evento_id, accion, creado_por, descripcion)
             VALUES (?, ?, ?, ?)`,
            [eventId, accion, creadoPor, descripcion]
        );
    }

    async insertQuoteSignedNotification(
        eventId: number,
        agenteId: number | null
    ): Promise<void> {
        try {
            let tableSolver = agenteId ? Number(agenteId) : 0;
            let sendForSales = "No";

            if (!tableSolver) {
                sendForSales = "3";
            } else {
                const [userRows] = await db.query<RowDataPacket[]>(
                    `SELECT id FROM users WHERE id = ? LIMIT 1`,
                    [tableSolver]
                );
                if (!userRows || userRows.length === 0) {
                    sendForSales = "3";
                }
            }

            const description = `La cotización con folio #00${eventId} ha sido firmada por el cliente`;
            await db.query(
                `INSERT INTO notifications
                    (titulo, descripcion, status, tipo, para_quien, para_rol, para_area, enviado_por)
                 VALUES (?, ?, 'enviada', 'alerta', ?, ?, 'No', '0')`,
                [
                    "El cliente firmó la cotización",
                    description,
                    String(tableSolver),
                    sendForSales,
                ]
            );
        } catch (error) {
            console.warn("No se pudo registrar notificación de firma:", error);
        }
    }
}
