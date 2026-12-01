import { RowDataPacket } from "mysql2";
import { db } from "../../../config/database";
import {
    INVENTORY_DAY_RESERVED_STATUSES,
    INVENTORY_EVENT_SEARCH_MIN_STATUS,
    INVENTORY_MOVEMENT_MIN_STATUS,
    INVENTORY_RANGE_EVENT_STATUSES,
    LOSS_NOTE_ADDED_IN,
} from "../../../constants/inventory.constants";
import {
    InventoryAllItem,
    InventoryCategory,
    InventoryDayDetailResult,
    InventoryDayEventDetailResult,
    InventoryDayEventSummary,
    InventoryDayMatrixResult,
    InventoryDayProductRow,
    InventoryRangeItem,
    LossNoteProductItem,
    MaintenanceCategoryInfo,
    ProductEventsResult,
} from "../interfaces/inventory.interface";
import { InventoryMapper } from "../mappers/inventory.mapper";
import { InventoryRepository } from "./inventory.repository";

function addDaysToIsoDate(isoDate: string, daysToAdd: number): string {
    const clean = String(isoDate || "").substring(0, 10);
    const parts = clean.split("-");
    if (parts.length !== 3) return clean;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);
    if (isNaN(year) || isNaN(month) || isNaN(day)) return clean;

    const dt = new Date(Date.UTC(year, month - 1, day + daysToAdd));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dt.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export class InventoryRepositoryMySQL implements InventoryRepository {
    async getInventoryAll(search?: string): Promise<InventoryAllItem[]> {
        const whereClauses: string[] = ["p.status > 0"];
        const params: any[] = [];

        if (search && search.trim() !== "") {
            whereClauses.push("(p.producto LIKE ? OR p.clave LIKE ?)");
            const like = `%${search.trim()}%`;
            params.push(like, like);
        }

        const sql = `
            SELECT
                p.id,
                p.clave,
                p.producto,
                p.imagen,
                p.stock,
                COALESCE(de.ocupado, 0) AS ocupado
            FROM producto p
            LEFT JOIN (
                SELECT producto_id, SUM(cantidad) AS ocupado
                FROM detalle_evento
                GROUP BY producto_id
            ) de ON de.producto_id = p.id
            WHERE ${whereClauses.join(" AND ")}
            ORDER BY p.id ASC
        `;

        const [rows] = await db.query<RowDataPacket[]>(sql, params);
        return rows.map((row) => InventoryMapper.toAllItem(row));
    }

    async getInventoryByDateRange(startDate: string, endDate: string): Promise<InventoryRangeItem[]> {
        const sql = `
            SELECT
                p.id AS producto_ids,
                p.producto,
                p.clave,
                p.imagen,
                p.stock AS totalP,
                SUM(de.cantidad_recibida) AS cantidad_recibida_total,
                hp.cantidad_productos AS cantidad_productos,
                SUM(CASE WHEN e.estatus >= ? THEN de.cantidad ELSE 0 END) AS cantidad_movimiento
            FROM producto p
            LEFT JOIN detalle_evento de ON p.id = de.producto_id
            LEFT JOIN evento e ON de.evento_id = e.id
            LEFT JOIN (
                SELECT producto_id, cantidad_productos
                FROM (
                    SELECT
                        producto_id,
                        cantidad_productos,
                        ROW_NUMBER() OVER (PARTITION BY producto_id ORDER BY created_at ASC, id ASC) AS rn
                    FROM historial_productos
                ) ranked
                WHERE rn = 1
            ) hp ON hp.producto_id = p.id
            WHERE e.fecha_evento BETWEEN ? AND ?
              AND e.estatus IN (?)
            GROUP BY p.id, p.producto, p.clave, p.imagen, p.stock, hp.cantidad_productos
            ORDER BY p.id ASC
        `;

        const [rows] = await db.query<RowDataPacket[]>(sql, [
            INVENTORY_MOVEMENT_MIN_STATUS,
            startDate,
            endDate,
            INVENTORY_RANGE_EVENT_STATUSES,
        ]);

        return rows.map((row) => InventoryMapper.toRangeItem(row));
    }

    async getProductEvents(
        productoId: number,
        startDate?: string,
        endDate?: string
    ): Promise<ProductEventsResult> {
        const whereClauses: string[] = [
            "de.producto_id = ?",
            "e.estatus > ?",
        ];
        const params: any[] = [productoId, INVENTORY_EVENT_SEARCH_MIN_STATUS];

        if (startDate && endDate) {
            whereClauses.push("e.fecha_evento BETWEEN ? AND ?");
            params.push(startDate, endDate);
        }

        const sql = `
            SELECT
                de.cantidad,
                de.cantidad_recibida,
                de.producto_id,
                e.id AS id_evento,
                e.cliente_id,
                e.estatus,
                e.status_recibido,
                e.fecha_entrega,
                e.fecha_recoleccion,
                COALESCE(pf.full_name, cl.nombre_completo, 'Sin cliente') AS full_name,
                COALESCE(emp.empresa, '') AS empresa
            FROM detalle_evento de
            JOIN evento e ON de.evento_id = e.id
            LEFT JOIN persona_fisica pf ON e.cliente_id = pf.id
            LEFT JOIN cliente cl ON e.cliente_id = cl.id
            LEFT JOIN empresas emp ON pf.empresa_id = emp.id
            WHERE ${whereClauses.join(" AND ")}
            ORDER BY e.fecha_entrega ASC, e.id ASC
        `;

        const [rows] = await db.query<RowDataPacket[]>(sql, params);
        const events = rows.map((row) => InventoryMapper.toProductEventUsage(row));
        const totalPerdidas = events.reduce((acc, item) => acc + item.perdida, 0);

        return {
            events,
            total_perdidas: totalPerdidas,
            startDate,
            endDate,
        };
    }

    async getLossNoteProducts(
        eventId: number,
        onlyLossNoteAdded: boolean
    ): Promise<LossNoteProductItem[]> {
        const whereClauses: string[] = ["de.evento_id = ?"];
        const params: any[] = [eventId];

        if (onlyLossNoteAdded) {
            whereClauses.push("de.agregado_en = ?");
            params.push(LOSS_NOTE_ADDED_IN);
        }

        const sql = `
            SELECT
                de.id,
                de.evento_id,
                de.producto_id,
                de.cantidad,
                de.cantidad_recibida,
                de.descuento,
                de.dias,
                de.agregado_en,
                de.precio_producto,
                de.precio_reposicion,
                p.producto,
                p.imagen,
                p.clave,
                p.precio_renta
            FROM detalle_evento de
            JOIN producto p ON de.producto_id = p.id
            WHERE ${whereClauses.join(" AND ")}
            ORDER BY p.id DESC
        `;

        const [rows] = await db.query<RowDataPacket[]>(sql, params);
        return rows.map((row) => InventoryMapper.toLossNoteProductItem(row));
    }

    async getDayCategories(): Promise<InventoryCategory[]> {
        const sql = `
            SELECT id, categoria
            FROM categoria_producto
            ORDER BY categoria ASC
        `;
        const [rows] = await db.query<RowDataPacket[]>(sql);
        return rows.map((row) => InventoryMapper.toCategory(row));
    }

    private buildProductScope(
        alias: string,
        categoria?: number | null,
        q?: string
    ): { clauses: string[]; params: any[] } {
        const clauses: string[] = [];
        const params: any[] = [];

        if (categoria && categoria > 0) {
            clauses.push(`${alias}.categoria_producto_id = ?`);
            params.push(categoria);
        }

        const trimmed = (q || "").trim();
        if (trimmed !== "") {
            clauses.push(`(${alias}.producto LIKE ? OR ${alias}.clave LIKE ?)`);
            const like = `%${trimmed}%`;
            params.push(like, like);
        }

        return { clauses, params };
    }

    async getDayMatrix(
        startDate: string,
        days: number,
        categoria?: number | null,
        q?: string,
        includeMaint: boolean = true
    ): Promise<InventoryDayMatrixResult> {
        const dayList: string[] = [];
        for (let i = 0; i < days; i++) {
            dayList.push(addDaysToIsoDate(startDate, i));
        }

        const windowStart = dayList[0];
        const windowEnd = dayList[dayList.length - 1];

        const prodScope = this.buildProductScope("p", categoria, q);
        const prodWhere = prodScope.clauses.length ? `WHERE ${prodScope.clauses.join(" AND ")}` : "";

        const productsSql = `
            SELECT
                p.id,
                p.clave,
                p.producto AS nombre,
                p.stock,
                p.dias_mantenimiento,
                cp.categoria AS categoria
            FROM producto p
            LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
            ${prodWhere}
            ORDER BY cp.categoria ASC, p.producto ASC
        `;

        const detailClauses: string[] = [
            "e.estatus IN (?)",
            "e.fecha_entrega <= ?",
        ];
        const detailParams: any[] = [INVENTORY_DAY_RESERVED_STATUSES, windowEnd];

        if (includeMaint) {
            detailClauses.push(
                "DATE_ADD(e.fecha_recoleccion, INTERVAL IFNULL(p.dias_mantenimiento, 0) DAY) >= ?"
            );
            detailParams.push(windowStart);
        } else {
            detailClauses.push("e.fecha_recoleccion >= ?");
            detailParams.push(windowStart);
        }

        const detScope = this.buildProductScope("p", categoria, q);
        detailClauses.push(...detScope.clauses);
        detailParams.push(...detScope.params);

        const detailsSql = `
            SELECT
                de.producto_id,
                de.cantidad,
                e.id AS evento_id,
                e.fecha_entrega,
                e.fecha_recoleccion,
                p.dias_mantenimiento
            FROM detalle_evento de
            JOIN evento e ON de.evento_id = e.id
            JOIN producto p ON p.id = de.producto_id
            WHERE ${detailClauses.join(" AND ")}
        `;

        const [[productRows], [detailRows]] = await Promise.all([
            db.query<RowDataPacket[]>(productsSql, prodScope.params),
            db.query<RowDataPacket[]>(detailsSql, detailParams),
        ]);

        // Indexar líneas por producto
        const byProd = new Map<number, RowDataPacket[]>();
        for (const r of detailRows) {
            const pid = Number(r.producto_id);
            let list = byProd.get(pid);
            if (!list) {
                list = [];
                byProd.set(pid, list);
            }
            list.push(r);
        }

        const dayEventSet: Record<string, Set<number>> = {};
        for (const d of dayList) {
            dayEventSet[d] = new Set<number>();
        }

        const rowsOut: InventoryDayProductRow[] = [];

        for (const p of productRows) {
            const pid = Number(p.id);
            const stock = Number(p.stock) || 0;
            const used: Record<string, number> = {};
            for (const d of dayList) {
                used[d] = 0;
            }

            const lines = byProd.get(pid) || [];
            for (const r of lines) {
                const startEv = String(r.fecha_entrega || "").substring(0, 10);
                let endEff = String(r.fecha_recoleccion || "").substring(0, 10);
                if (includeMaint) {
                    const maintDays = Number(r.dias_mantenimiento) || 0;
                    if (maintDays > 0) {
                        endEff = addDaysToIsoDate(endEff, maintDays);
                    }
                }
                const qty = Number(r.cantidad) || 0;
                const evId = Number(r.evento_id);

                for (const d of dayList) {
                    if (startEv <= d && d <= endEff) {
                        used[d] += qty;
                        dayEventSet[d].add(evId);
                    }
                }
            }

            const daysArr: Record<string, number> = {};
            for (const d of dayList) {
                daysArr[d] = stock - used[d];
            }

            rowsOut.push({
                id: pid,
                clave: p.clave || "",
                nombre: p.nombre || "",
                categoria: p.categoria || null,
                stock,
                days: daysArr,
            });
        }

        const dayCounts: Record<string, number> = {};
        for (const d of dayList) {
            dayCounts[d] = dayEventSet[d].size;
        }

        return {
            start_date: windowStart,
            end_date: windowEnd,
            days: dayList,
            day_counts: dayCounts,
            products: rowsOut,
            maintenance: includeMaint,
        };
    }

    async getDayDetail(
        date: string,
        categoria?: number | null,
        q?: string,
        includeMaint: boolean = true
    ): Promise<InventoryDayDetailResult> {
        const clauses: string[] = [
            "e.estatus IN (?)",
            "e.fecha_entrega <= ?",
        ];
        const params: any[] = [INVENTORY_DAY_RESERVED_STATUSES, date];

        if (includeMaint) {
            clauses.push(
                "DATE_ADD(e.fecha_recoleccion, INTERVAL IFNULL(p.dias_mantenimiento, 0) DAY) >= ?"
            );
            params.push(date);
        } else {
            clauses.push("e.fecha_recoleccion >= ?");
            params.push(date);
        }

        const scope = this.buildProductScope("p", categoria, q);
        clauses.push(...scope.clauses);
        params.push(...scope.params);

        const sql = `
            SELECT
                de.producto_id,
                de.cantidad,
                e.id AS evento_id,
                e.fecha_entrega,
                COALESCE(pf.full_name, cl.nombre_completo) AS cliente
            FROM detalle_evento de
            JOIN evento e ON de.evento_id = e.id
            JOIN producto p ON p.id = de.producto_id
            LEFT JOIN persona_fisica pf ON pf.id = e.cliente_id
            LEFT JOIN cliente cl ON cl.id = e.cliente_id
            WHERE ${clauses.join(" AND ")}
            ORDER BY e.fecha_entrega ASC, e.id ASC
        `;

        const [rows] = await db.query<RowDataPacket[]>(sql, params);

        const events: InventoryDayEventSummary[] = [];
        const seenEv = new Set<number>();
        const matrix: Record<number, Record<number, number>> = {};

        for (const r of rows) {
            const evId = Number(r.evento_id);
            const pid = Number(r.producto_id);
            const qty = Number(r.cantidad) || 0;

            if (!seenEv.has(evId)) {
                seenEv.add(evId);
                events.push({
                    id: evId,
                    cliente: r.cliente !== null && r.cliente !== undefined ? String(r.cliente) : "Sin cliente",
                });
            }

            if (!matrix[pid]) {
                matrix[pid] = {};
            }
            matrix[pid][evId] = (matrix[pid][evId] || 0) + qty;
        }

        return {
            date,
            events,
            rows: matrix,
        };
    }

    async getDayEventDetail(eventId: number): Promise<InventoryDayEventDetailResult | null> {
        const headerSql = `
            SELECT
                e.id,
                e.estatus,
                e.fecha_entrega,
                e.fecha_recoleccion,
                COALESCE(pf.full_name, cl.nombre_completo) AS cliente,
                te.evento AS tipo_evento,
                u.name AS agente
            FROM evento e
            LEFT JOIN persona_fisica pf ON pf.id = e.cliente_id
            LEFT JOIN cliente cl ON cl.id = e.cliente_id
            LEFT JOIN tipo_evento te ON te.id = e.tipo_evento
            LEFT JOIN users u ON u.id = e.agente_id
            WHERE e.id = ?
            LIMIT 1
        `;

        const itemsSql = `
            SELECT
                de.producto_id,
                p.clave,
                p.producto AS nombre,
                cp.categoria,
                de.cantidad,
                de.precio_producto
            FROM detalle_evento de
            JOIN producto p ON p.id = de.producto_id
            LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
            WHERE de.evento_id = ?
            ORDER BY cp.categoria ASC, p.producto ASC
        `;

        const [[headerRows], [itemRows]] = await Promise.all([
            db.query<RowDataPacket[]>(headerSql, [eventId]),
            db.query<RowDataPacket[]>(itemsSql, [eventId]),
        ]);

        if (!headerRows.length) {
            return null;
        }

        return {
            evento: InventoryMapper.toDayEventHeader(headerRows[0]),
            items: itemRows.map((row) => InventoryMapper.toDayEventItem(row)),
        };
    }

    async getMaintenanceInfo(): Promise<MaintenanceCategoryInfo[]> {
        const sql = `
            SELECT
                COALESCE(cp.categoria, 'Sin categoría') AS categoria,
                IFNULL(p.dias_mantenimiento, 0) AS dias,
                COUNT(*) AS total
            FROM producto p
            LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
            GROUP BY categoria, dias
            ORDER BY categoria ASC, dias ASC
        `;

        const [rows] = await db.query<RowDataPacket[]>(sql);

        const byCat = new Map<string, MaintenanceCategoryInfo>();
        for (const r of rows) {
            const catName = String(r.categoria || "Sin categoría");
            const dias = Number(r.dias) || 0;
            const total = Number(r.total) || 0;

            let entry = byCat.get(catName);
            if (!entry) {
                entry = {
                    categoria: catName,
                    valores: [],
                    total: 0,
                };
                byCat.set(catName, entry);
            }
            entry.valores.push({ dias, total });
            entry.total += total;
        }

        return Array.from(byCat.values());
    }
}
