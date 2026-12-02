import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../../../config/database";
import {
    StatusDeposito,
    StatusEntrega,
    StatusEvent,
    StatusRecibido,
} from "../../../constants/status_events";
import {
    ConfirmReceivedItemInput,
    ConfirmReceivedResult,
    InternalCommentItem,
    InternalCommentRow,
    WarehouseColumn,
    WarehouseDetailProductRow,
    WarehouseEventDetailResponse,
    WarehouseEventItem,
    WarehouseEventRow,
    WarehouseListFilters,
} from "../interfaces/warehouse.interface";
import {
    mapInternalComment,
    mapWarehouseDetailProduct,
    mapWarehouseEventRow,
} from "../mappers/warehouse.mapper";
import { WarehouseRepository } from "./warehouse.repository";

const BASE_WAREHOUSE_SELECT = `
    SELECT
        e.id,
        e.fecha_cotizacion,
        e.cliente_id,
        e.agente_id,
        e.estatus,
        e.tipo_venta,
        e.tipo_evento,
        e.no_personas,
        e.deposito,
        e.status_deposito,
        e.fecha_evento,
        e.hora_evento,
        e.fecha_entrega,
        e.hora_entrega,
        e.tipo_horario_entrega,
        e.hora_entrega_fin,
        e.fecha_recoleccion,
        e.hora_recoleccion,
        e.tipo_horario_recoleccion,
        e.hora_recoleccion_fin,
        e.domicilio_entrega,
        e.domicilio_recoleccion,
        e.status_entrega,
        e.status_recibido,
        e.status_pago,
        e.firma,
        e.firma_logistica,
        e.firma_remision,
        e.status_firmas,
        cliente.full_name AS cliente,
        cliente.num_tel,
        cliente.email,
        empresas.empresa,
        users.name AS agente,
        tipo_evento.evento AS evento,
        COALESCE(last_comment.comentario, '') AS comentario,
        COALESCE(de_agg.total_items, 0) AS total_items,
        COALESCE(de_agg.total_cantidad, 0) AS total_cantidad,
        COALESCE(de_agg.total_recibida, 0) AS total_recibida
    FROM evento e
    LEFT JOIN persona_fisica AS cliente ON cliente.id = e.cliente_id
    LEFT JOIN empresas ON cliente.empresa_id = empresas.id
    LEFT JOIN users ON users.id = e.agente_id
    LEFT JOIN tipo_evento ON tipo_evento.id = e.tipo_evento
    LEFT JOIN (
        SELECT c1.evento_id, c1.comentario
        FROM comentarios_internos c1
        INNER JOIN (
            SELECT evento_id, MAX(id) AS max_id
            FROM comentarios_internos
            GROUP BY evento_id
        ) c2 ON c1.id = c2.max_id
    ) AS last_comment ON last_comment.evento_id = e.id
    LEFT JOIN (
        SELECT
            evento_id,
            COUNT(*) AS total_items,
            COALESCE(SUM(cantidad), 0) AS total_cantidad,
            COALESCE(SUM(cantidad_recibida), 0) AS total_recibida
        FROM detalle_evento
        GROUP BY evento_id
    ) AS de_agg ON de_agg.evento_id = e.id
`;

function formatDateYMD(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function resolveDateRange(filters: WarehouseListFilters): { start?: string; end?: string; collectedOnly?: boolean } {
    if (filters.startDate && filters.endDate) {
        return { start: filters.startDate, end: filters.endDate };
    }

    const range = filters.range || "default";
    if (range === "all") {
        return {};
    }
    if (range === "collected") {
        return { collectedOnly: true };
    }

    const now = new Date();
    if (range === "week") {
        const day = now.getDay();
        const diffToMonday = day === 0 ? -6 : 1 - day;
        const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
        const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
        return { start: formatDateYMD(monday), end: formatDateYMD(sunday) };
    }
    if (range === "month") {
        const first = new Date(now.getFullYear(), now.getMonth(), 1);
        const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        return { start: formatDateYMD(first), end: formatDateYMD(last) };
    }

    // Legacy default: -4 days to +4 days (matches getWarehouseEventsOptimized)
    const fourDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 4);
    const fourDaysAfter = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 4);
    return { start: formatDateYMD(fourDaysAgo), end: formatDateYMD(fourDaysAfter) };
}

export class WarehouseRepositoryMySQL implements WarehouseRepository {
    private async findMappedEventById(eventId: number): Promise<WarehouseEventItem | null> {
        const [rows] = await db.query<RowDataPacket[]>(
            `${BASE_WAREHOUSE_SELECT} WHERE e.id = ? LIMIT 1`,
            [eventId]
        );
        if (!rows.length) return null;
        return mapWarehouseEventRow(rows[0] as WarehouseEventRow);
    }

    async getWarehouseEvents(filters: WarehouseListFilters): Promise<WarehouseEventItem[]> {
        const whereClauses: string[] = [
            "e.estatus > 1",
            "(e.estatus IN (2, 3) OR e.status_entrega IN (2, 20, 21) OR e.status_recibido IN (1, 2))",
        ];
        const params: Array<string | number> = [];

        const trimmedSearch = (filters.search || "").trim();
        if (trimmedSearch) {
            const cleanSearch = trimmedSearch.replace(/^0+/, "") || trimmedSearch;
            const likeVal = `%${trimmedSearch}%`;
            const likeClean = `%${cleanSearch}%`;
            whereClauses.push(
                `(CAST(e.id AS CHAR) LIKE ? OR CAST(e.id AS CHAR) LIKE ? OR cliente.full_name LIKE ? OR empresas.empresa LIKE ? OR users.name LIKE ? OR tipo_evento.evento LIKE ? OR e.domicilio_entrega LIKE ?)`
            );
            params.push(likeVal, likeClean, likeVal, likeVal, likeVal, likeVal, likeVal);
        }

        // Apply date filter when explicit startDate/endDate are provided, OR when no search is active
        const hasExplicitDates = Boolean(filters.startDate && filters.endDate);
        if (hasExplicitDates || !trimmedSearch) {
            const resolved = resolveDateRange(filters);
            if (resolved.collectedOnly) {
                whereClauses.push("e.fecha_recoleccion <= CURDATE()");
            } else if (resolved.start && resolved.end) {
                whereClauses.push(
                    "((e.fecha_entrega BETWEEN ? AND ?) OR (e.fecha_recoleccion BETWEEN ? AND ?))"
                );
                params.push(resolved.start, resolved.end, resolved.start, resolved.end);
            }
        }

        if (filters.statusEntrega !== undefined && filters.statusEntrega !== null) {
            whereClauses.push("e.status_entrega = ?");
            params.push(filters.statusEntrega);
        }

        if (filters.statusRecibido !== undefined && filters.statusRecibido !== null) {
            whereClauses.push("e.status_recibido = ?");
            params.push(filters.statusRecibido);
        }

        if (filters.agenteId !== undefined && filters.agenteId !== null) {
            whereClauses.push("e.agente_id = ?");
            params.push(filters.agenteId);
        }

        const sql = `
            ${BASE_WAREHOUSE_SELECT}
            WHERE ${whereClauses.join(" AND ")}
            ORDER BY e.id DESC
            LIMIT 300
        `;

        const [rows] = await db.query<RowDataPacket[]>(sql, params);
        const mapped = (rows as WarehouseEventRow[]).map(mapWarehouseEventRow);

        if (filters.column) {
            return mapped.filter((item) => item.column === filters.column);
        }

        return mapped;
    }

    async getEventDetailById(eventId: number): Promise<WarehouseEventDetailResponse | null> {
        const event = await this.findMappedEventById(eventId);
        if (!event) return null;

        const [itemRows] = await db.query<RowDataPacket[]>(
            `
            SELECT
                de.id AS detalle_id,
                de.evento_id,
                de.producto_id,
                de.cantidad,
                de.cantidad_recibida,
                de.descuento,
                de.dias,
                de.row_position,
                de.nota_descuento,
                de.agregado_por,
                de.agregado_en,
                de.precio_producto,
                de.precio_reposicion,
                p.clave,
                p.producto,
                p.imagen,
                p.stock
            FROM detalle_evento de
            LEFT JOIN producto p ON p.id = de.producto_id
            WHERE de.evento_id = ?
            ORDER BY de.row_position ASC, de.id ASC
            `,
            [eventId]
        );

        const items = (itemRows as WarehouseDetailProductRow[]).map(mapWarehouseDetailProduct);

        const summary = items.reduce(
            (acc, item) => {
                acc.totalItems += 1;
                acc.totalCantidad += item.cantidad;
                acc.totalRecibida += item.cantidadRecibida;
                acc.totalFaltante += item.faltante;
                return acc;
            },
            { totalItems: 0, totalCantidad: 0, totalRecibida: 0, totalFaltante: 0 }
        );

        return { event, items, summary };
    }

    async updateWarehouseColumn(
        eventId: number,
        targetColumn: WarehouseColumn
    ): Promise<WarehouseEventItem | null> {
        const [existing] = await db.query<RowDataPacket[]>(
            "SELECT id FROM evento WHERE id = ? LIMIT 1",
            [eventId]
        );
        if (!existing.length) return null;

        switch (targetColumn) {
            case "confirmado":
                await db.query(
                    "UPDATE evento SET estatus = ?, status_entrega = ?, status_recibido = ? WHERE id = ?",
                    [StatusEvent.Confirmado, StatusEntrega.Pendiente, StatusRecibido.Pendiente, eventId]
                );
                break;
            case "preparacion":
                await db.query(
                    "UPDATE evento SET status_entrega = ?, status_recibido = ? WHERE id = ?",
                    [StatusEntrega.EnPreparacion, StatusRecibido.Pendiente, eventId]
                );
                break;
            case "listos":
                await db.query(
                    "UPDATE evento SET status_entrega = ?, status_recibido = ? WHERE id = ?",
                    [StatusEntrega.ListoParaEntrega, StatusRecibido.Pendiente, eventId]
                );
                break;
            case "transito":
                await db.query(
                    "UPDATE evento SET status_entrega = ?, status_recibido = ? WHERE id = ?",
                    [StatusEntrega.EnTransito, StatusRecibido.Pendiente, eventId]
                );
                break;
            case "con_nota":
                await db.query(
                    "UPDATE evento SET status_recibido = ?, estatus = ? WHERE id = ?",
                    [StatusRecibido.NotaPerdida, StatusEvent.Finalizado, eventId]
                );
                break;
            case "recibido":
                await db.query(
                    "UPDATE evento SET status_recibido = ?, estatus = ? WHERE id = ?",
                    [StatusRecibido.Finalizado, StatusEvent.Finalizado, eventId]
                );
                break;
        }

        return this.findMappedEventById(eventId);
    }

    async updateStatusEntrega(
        eventId: number,
        statusEntrega: number
    ): Promise<WarehouseEventItem | null> {
        const [result] = await db.query<ResultSetHeader>(
            "UPDATE evento SET status_entrega = ? WHERE id = ?",
            [statusEntrega, eventId]
        );
        if (result.affectedRows === 0) return null;
        return this.findMappedEventById(eventId);
    }

    async updateReceivedQuantity(
        eventId: number,
        productoId: number,
        cantidadRecibida: number,
        rowPosition?: number
    ): Promise<number> {
        if (rowPosition !== undefined && rowPosition !== null) {
            const [res] = await db.query<ResultSetHeader>(
                "UPDATE detalle_evento SET cantidad_recibida = ? WHERE evento_id = ? AND producto_id = ? AND row_position = ?",
                [cantidadRecibida, eventId, productoId, rowPosition]
            );
            return res.affectedRows;
        }
        const [res] = await db.query<ResultSetHeader>(
            "UPDATE detalle_evento SET cantidad_recibida = ? WHERE evento_id = ? AND producto_id = ?",
            [cantidadRecibida, eventId, productoId]
        );
        return res.affectedRows;
    }

    async confirmProductsReceived(
        eventId: number,
        items: ConfirmReceivedItemInput[],
        userId: number,
        userName: string
    ): Promise<ConfirmReceivedResult | null> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [eventRows] = await conn.query<RowDataPacket[]>(
                "SELECT id FROM evento WHERE id = ? LIMIT 1",
                [eventId]
            );
            if (!eventRows.length) {
                await conn.rollback();
                return null;
            }

            for (const item of items) {
                const notaDescuento = item.notaDescuento ?? 0;
                if (item.detalleId) {
                    await conn.query(
                        "UPDATE detalle_evento SET cantidad_recibida = ?, nota_descuento = ? WHERE id = ? AND evento_id = ?",
                        [item.cantidadRecibida, notaDescuento, item.detalleId, eventId]
                    );
                } else if (item.rowPosition !== undefined && item.rowPosition !== null) {
                    await conn.query(
                        "UPDATE detalle_evento SET cantidad_recibida = ?, nota_descuento = ? WHERE evento_id = ? AND producto_id = ? AND row_position = ?",
                        [item.cantidadRecibida, notaDescuento, eventId, item.productoId, item.rowPosition]
                    );
                } else {
                    await conn.query(
                        "UPDATE detalle_evento SET cantidad_recibida = ?, nota_descuento = ? WHERE evento_id = ? AND producto_id = ?",
                        [item.cantidadRecibida, notaDescuento, eventId, item.productoId]
                    );
                }
            }

            const [missingRows] = await conn.query<RowDataPacket[]>(
                "SELECT id, producto_id, cantidad, cantidad_recibida FROM detalle_evento WHERE cantidad_recibida < cantidad AND evento_id = ?",
                [eventId]
            );

            let totalMissingUnits = 0;

            if (missingRows.length > 0) {
                for (const row of missingRows) {
                    const cantPerdida = Number(row.cantidad) - Number(row.cantidad_recibida);
                    totalMissingUnits += cantPerdida;
                    const productoId = Number(row.producto_id);

                    const [prodRows] = await conn.query<RowDataPacket[]>(
                        "SELECT id, stock FROM producto WHERE id = ? LIMIT 1",
                        [productoId]
                    );
                    if (prodRows.length > 0) {
                        const oldStock = Number(prodRows[0].stock ?? 0);
                        const newStock = oldStock - cantPerdida;

                        await conn.query("UPDATE producto SET stock = ? WHERE id = ?", [
                            newStock,
                            productoId,
                        ]);

                        await conn.query(
                            `INSERT INTO historial_productos
                                (producto_id, cantidad_productos, created_for, tipo_nota, evento_id, stock_acumulado)
                             VALUES (?, ?, ?, 3, ?, 0)`,
                            [productoId, newStock, userId, eventId]
                        );

                        await conn.query(
                            `INSERT INTO producto_logs
                                (producto_id, accion, nueva_dato, viejo_dato, creado_por)
                             VALUES (?, 'Perdida Evento', ?, ?, ?)`,
                            [
                                productoId,
                                JSON.stringify({ id: productoId, stock: newStock }),
                                JSON.stringify({ id: productoId, stock: oldStock }),
                                userName,
                            ]
                        );
                    }
                }

                await conn.query(
                    `INSERT INTO evento_logs (evento_id, accion, creado_por, descripcion)
                     VALUES (?, 'Devolución incompleta', ?, ?)`,
                    [eventId, userName, JSON.stringify(missingRows)]
                );

                await conn.query(
                    "UPDATE evento SET status_recibido = ?, status_deposito = ?, estatus = ? WHERE id = ?",
                    [
                        StatusRecibido.NotaPerdida,
                        StatusDeposito.PerdidasPendientes,
                        StatusEvent.Finalizado,
                        eventId,
                    ]
                );

                await conn.commit();
                return {
                    eventId,
                    statusRecibido: StatusRecibido.NotaPerdida,
                    estatus: StatusEvent.Finalizado,
                    missingItemsCount: missingRows.length,
                    totalMissingUnits,
                };
            }

            await conn.query(
                `INSERT INTO evento_logs (evento_id, accion, creado_por, descripcion)
                 VALUES (?, 'Devolución completa', ?, ?)`,
                [eventId, userName, JSON.stringify(items)]
            );

            await conn.query(
                "UPDATE evento SET status_recibido = ?, estatus = ? WHERE id = ?",
                [StatusRecibido.Finalizado, StatusEvent.Finalizado, eventId]
            );

            await conn.commit();
            return {
                eventId,
                statusRecibido: StatusRecibido.Finalizado,
                estatus: StatusEvent.Finalizado,
                missingItemsCount: 0,
                totalMissingUnits: 0,
            };
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    async completeEvent(eventId: number, userName: string): Promise<WarehouseEventItem | null> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [eventRows] = await conn.query<RowDataPacket[]>(
                "SELECT id FROM evento WHERE id = ? LIMIT 1",
                [eventId]
            );
            if (!eventRows.length) {
                await conn.rollback();
                return null;
            }

            await conn.query(
                "UPDATE detalle_evento SET cantidad_recibida = cantidad WHERE evento_id = ?",
                [eventId]
            );

            await conn.query(
                "UPDATE evento SET status_recibido = ?, estatus = ? WHERE id = ?",
                [StatusRecibido.Finalizado, StatusEvent.Finalizado, eventId]
            );

            const [details] = await conn.query<RowDataPacket[]>(
                "SELECT id, producto_id, cantidad, cantidad_recibida FROM detalle_evento WHERE evento_id = ?",
                [eventId]
            );

            await conn.query(
                `INSERT INTO evento_logs (evento_id, accion, creado_por, descripcion)
                 VALUES (?, 'Devolución completa', ?, ?)`,
                [eventId, userName, JSON.stringify(details)]
            );

            await conn.commit();
            return this.findMappedEventById(eventId);
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    async passToLossNote(eventId: number, userName: string): Promise<WarehouseEventItem | null> {
        const [eventRows] = await db.query<RowDataPacket[]>(
            "SELECT id FROM evento WHERE id = ? LIMIT 1",
            [eventId]
        );
        if (!eventRows.length) return null;

        await db.query(
            "UPDATE evento SET status_recibido = ?, estatus = ? WHERE id = ?",
            [StatusRecibido.NotaPerdida, StatusEvent.Finalizado, eventId]
        );

        await db.query(
            `INSERT INTO evento_logs (evento_id, accion, creado_por, descripcion)
             VALUES (?, 'Nota de pérdida', ?, ?)`,
            [eventId, userName, JSON.stringify({ eventId, status_recibido: StatusRecibido.NotaPerdida })]
        );

        return this.findMappedEventById(eventId);
    }

    async saveRemissionSignature(
        eventId: number,
        fileName: string,
        userName: string
    ): Promise<WarehouseEventItem | null> {
        const [eventRows] = await db.query<RowDataPacket[]>(
            "SELECT id FROM evento WHERE id = ? LIMIT 1",
            [eventId]
        );
        if (!eventRows.length) return null;

        await db.query(
            "UPDATE evento SET firma_remision = ?, status_firmas = 'Remisión Firmada' WHERE id = ?",
            [fileName, eventId]
        );

        const updated = await this.findMappedEventById(eventId);

        await db.query(
            `INSERT INTO evento_logs (evento_id, accion, creado_por, descripcion)
             VALUES (?, 'Firma de Orden de Remisión', ?, ?)`,
            [
                eventId,
                `Firmado por el cliente y agente ${userName}`.slice(0, 70),
                JSON.stringify({ eventId, firma_remision: fileName, status_firmas: "Remisión Firmada" }),
            ]
        );

        return updated;
    }

    async getInternalComments(eventId: number): Promise<InternalCommentItem[]> {
        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT id, comentario, evento_id, user_id, user_name, created_at, updated_at
             FROM comentarios_internos
             WHERE evento_id = ?
             ORDER BY id DESC`,
            [eventId]
        );
        return (rows as InternalCommentRow[]).map(mapInternalComment);
    }

    async createInternalComment(
        eventId: number,
        userId: number,
        userName: string,
        comentario: string
    ): Promise<InternalCommentItem> {
        const safeUserName = userName.slice(0, 45);
        const safeComment = comentario.trim().slice(0, 255);
        const [res] = await db.query<ResultSetHeader>(
            `INSERT INTO comentarios_internos (comentario, evento_id, user_id, user_name, created_at, updated_at)
             VALUES (?, ?, ?, ?, NOW(), NOW())`,
            [safeComment, eventId, userId, safeUserName]
        );

        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT id, comentario, evento_id, user_id, user_name, created_at, updated_at
             FROM comentarios_internos
             WHERE id = ? LIMIT 1`,
            [res.insertId]
        );
        return mapInternalComment(rows[0] as InternalCommentRow);
    }

    async updateInternalComment(
        commentId: number,
        userId: number,
        comentario: string
    ): Promise<{ updated: boolean; forbidden?: boolean; comment?: InternalCommentItem }> {
        const [existing] = await db.query<RowDataPacket[]>(
            "SELECT id, user_id FROM comentarios_internos WHERE id = ? LIMIT 1",
            [commentId]
        );
        if (!existing.length) {
            return { updated: false };
        }
        if (Number(existing[0].user_id) !== Number(userId)) {
            return { updated: false, forbidden: true };
        }

        const safeComment = comentario.trim().slice(0, 255);
        await db.query(
            "UPDATE comentarios_internos SET comentario = ?, updated_at = NOW() WHERE id = ?",
            [safeComment, commentId]
        );

        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT id, comentario, evento_id, user_id, user_name, created_at, updated_at
             FROM comentarios_internos
             WHERE id = ? LIMIT 1`,
            [commentId]
        );
        return { updated: true, comment: mapInternalComment(rows[0] as InternalCommentRow) };
    }

    async deleteInternalComment(
        commentId: number,
        userId: number
    ): Promise<{ deleted: boolean; forbidden?: boolean }> {
        const [existing] = await db.query<RowDataPacket[]>(
            "SELECT id, user_id FROM comentarios_internos WHERE id = ? LIMIT 1",
            [commentId]
        );
        if (!existing.length) {
            return { deleted: false };
        }
        if (Number(existing[0].user_id) !== Number(userId)) {
            return { deleted: false, forbidden: true };
        }

        await db.query("DELETE FROM comentarios_internos WHERE id = ?", [commentId]);
        return { deleted: true };
    }

    async getUserNameById(userId: number): Promise<string> {
        const [rows] = await db.query<RowDataPacket[]>(
            "SELECT name, email FROM users WHERE id = ? LIMIT 1",
            [userId]
        );
        if (!rows.length) return "Usuario";
        return String(rows[0].name || rows[0].email || "Usuario");
    }
}
