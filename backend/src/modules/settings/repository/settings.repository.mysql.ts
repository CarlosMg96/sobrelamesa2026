import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../../../config/database";
import {
    ensureHolidaysTableAndSeed,
    getMexicanHolidaysForYear,
} from "../../events/utils/holidays";
import {
    CreateEventTypeInput,
    CreateHolidayInput,
    CreatePolicyInput,
    EventTypeRow,
    HolidayRow,
    PolicyRow,
    ReorderPolicyItem,
    SeedHolidaysResult,
    SettingsSummaryDTO,
    UpdateEventTypeInput,
    UpdateHolidayInput,
    UpdatePolicyInput,
} from "../interfaces/settings.interface";
import { SettingsRepository } from "./settings.repository";

const HOLIDAY_SELECT = `
    SELECT
        id,
        DATE_FORMAT(fecha, '%Y-%m-%d') AS fecha,
        nombre,
        tipo,
        bloqueado,
        tipo_accion,
        costo_extra,
        porcentaje_extra,
        forzar_tipo_horario,
        notas,
        created_by,
        created_at,
        updated_at
    FROM dias_feriados
`;

const POLICY_SELECT = `
    SELECT
        p.id,
        p.politicas,
        p.type_politicas,
        p.row_order,
        p.created_for,
        u.name AS created_by_name,
        p.status,
        p.created_at,
        p.updated_at
    FROM politicas p
    LEFT JOIN users u ON u.id = p.created_for
`;

const EVENT_TYPE_SELECT = `
    SELECT
        id,
        evento,
        status,
        created_at,
        updated_at
    FROM tipo_evento
`;

export class SettingsRepositoryMySQL implements SettingsRepository {
    // =========================================================================
    // SUMMARY
    // =========================================================================
    async getSummary(currentYear: number): Promise<SettingsSummaryDTO> {
        await ensureHolidaysTableAndSeed([currentYear]);

        const [[holidayStats], [policyStats], [eventTypeStats]] = await Promise.all([
            db.query<RowDataPacket[]>(
                `SELECT
                    COUNT(*) AS totalAll,
                    SUM(CASE WHEN bloqueado = 1 THEN 1 ELSE 0 END) AS blockedAll,
                    SUM(CASE WHEN YEAR(fecha) = ? THEN 1 ELSE 0 END) AS totalCurrentYear,
                    SUM(CASE WHEN YEAR(fecha) = ? AND bloqueado = 1 THEN 1 ELSE 0 END) AS blockedCurrentYear
                 FROM dias_feriados`,
                [currentYear, currentYear]
            ),
            db.query<RowDataPacket[]>(
                `SELECT
                    COUNT(*) AS total,
                    SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) AS active
                 FROM politicas`
            ),
            db.query<RowDataPacket[]>(
                `SELECT
                    COUNT(*) AS total,
                    SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) AS active
                 FROM tipo_evento`
            ),
        ]);

        const h = (holidayStats?.[0] || {}) as Record<string, any>;
        const p = (policyStats?.[0] || {}) as Record<string, any>;
        const e = (eventTypeStats?.[0] || {}) as Record<string, any>;

        return {
            holidays: {
                totalCurrentYear: Number(h.totalCurrentYear) || 0,
                blockedCurrentYear: Number(h.blockedCurrentYear) || 0,
                totalAll: Number(h.totalAll) || 0,
                blockedAll: Number(h.blockedAll) || 0,
            },
            policies: {
                active: Number(p.active) || 0,
                total: Number(p.total) || 0,
            },
            eventTypes: {
                active: Number(e.active) || 0,
                total: Number(e.total) || 0,
            },
        };
    }

    // =========================================================================
    // HOLIDAYS (dias_feriados)
    // =========================================================================
    async findHolidays(year?: number | "ALL"): Promise<HolidayRow[]> {
        if (typeof year === "number" && Number.isInteger(year)) {
            await ensureHolidaysTableAndSeed([year]);
        } else {
            await ensureHolidaysTableAndSeed();
        }

        if (typeof year === "number" && Number.isInteger(year)) {
            const [rows] = await db.query<RowDataPacket[]>(
                `${HOLIDAY_SELECT} WHERE YEAR(fecha) = ? ORDER BY fecha ASC`,
                [year]
            );
            return rows as HolidayRow[];
        }

        const [rows] = await db.query<RowDataPacket[]>(`${HOLIDAY_SELECT} ORDER BY fecha ASC`);
        return rows as HolidayRow[];
    }

    async findHolidayById(id: number): Promise<HolidayRow | null> {
        await ensureHolidaysTableAndSeed();
        const [rows] = await db.query<RowDataPacket[]>(`${HOLIDAY_SELECT} WHERE id = ? LIMIT 1`, [id]);
        return (rows?.[0] as HolidayRow) || null;
    }

    async findHolidayByDate(fecha: string): Promise<HolidayRow | null> {
        await ensureHolidaysTableAndSeed();
        const [rows] = await db.query<RowDataPacket[]>(
            `${HOLIDAY_SELECT} WHERE fecha = ? LIMIT 1`,
            [fecha]
        );
        return (rows?.[0] as HolidayRow) || null;
    }

    async createHoliday(data: CreateHolidayInput): Promise<HolidayRow> {
        await ensureHolidaysTableAndSeed();

        const bloqueado = data.bloqueado === undefined ? 1 : data.bloqueado ? 1 : 0;
        const tipo = data.tipo || "PERSONALIZADO";
        const tipoAccion = data.tipo_accion || "ALERTA";
        const costoExtra = Number(data.costo_extra) || 0;
        const porcentajeExtra = Number(data.porcentaje_extra) || 0;
        const forzarTipoHorario = data.forzar_tipo_horario || null;
        const notas = data.notas ?? null;
        const createdBy = data.created_by ?? null;

        const [result] = await db.query<ResultSetHeader>(
            `INSERT INTO dias_feriados
                (fecha, nombre, tipo, bloqueado, tipo_accion, costo_extra, porcentaje_extra, forzar_tipo_horario, notas, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
            [
                data.fecha,
                data.nombre,
                tipo,
                bloqueado,
                tipoAccion,
                costoExtra,
                porcentajeExtra,
                forzarTipoHorario,
                notas,
                createdBy,
            ]
        );

        const created = await this.findHolidayById(result.insertId);
        if (!created) {
            throw new Error("No se pudo recuperar el día feriado creado");
        }
        return created;
    }

    async updateHoliday(id: number, data: UpdateHolidayInput): Promise<HolidayRow | null> {
        await ensureHolidaysTableAndSeed();
        const existing = await this.findHolidayById(id);
        if (!existing) return null;

        const fecha = data.fecha !== undefined ? data.fecha : String(existing.fecha);
        const nombre = data.nombre !== undefined ? data.nombre : String(existing.nombre);
        const tipo = data.tipo !== undefined ? data.tipo : String(existing.tipo);
        const bloqueado =
            data.bloqueado !== undefined ? (data.bloqueado ? 1 : 0) : Number(existing.bloqueado);
        const tipoAccion =
            data.tipo_accion !== undefined ? data.tipo_accion : String(existing.tipo_accion);
        const costoExtra =
            data.costo_extra !== undefined ? Number(data.costo_extra) : Number(existing.costo_extra);
        const porcentajeExtra =
            data.porcentaje_extra !== undefined
                ? Number(data.porcentaje_extra)
                : Number(existing.porcentaje_extra);
        const forzarTipoHorario =
            data.forzar_tipo_horario !== undefined
                ? data.forzar_tipo_horario
                : existing.forzar_tipo_horario;
        const notas = data.notas !== undefined ? data.notas : existing.notas;

        await db.query<ResultSetHeader>(
            `UPDATE dias_feriados
             SET fecha = ?,
                 nombre = ?,
                 tipo = ?,
                 bloqueado = ?,
                 tipo_accion = ?,
                 costo_extra = ?,
                 porcentaje_extra = ?,
                 forzar_tipo_horario = ?,
                 notas = ?,
                 updated_at = NOW()
             WHERE id = ?`,
            [
                fecha,
                nombre,
                tipo,
                bloqueado,
                tipoAccion,
                costoExtra,
                porcentajeExtra,
                forzarTipoHorario,
                notas,
                id,
            ]
        );

        return this.findHolidayById(id);
    }

    async toggleHolidayBlocked(id: number): Promise<HolidayRow | null> {
        await ensureHolidaysTableAndSeed();
        const existing = await this.findHolidayById(id);
        if (!existing) return null;

        const nextBlocked = Number(existing.bloqueado) === 1 ? 0 : 1;
        await db.query<ResultSetHeader>(
            `UPDATE dias_feriados SET bloqueado = ?, updated_at = NOW() WHERE id = ?`,
            [nextBlocked, id]
        );

        return this.findHolidayById(id);
    }

    async deleteHoliday(id: number): Promise<boolean> {
        await ensureHolidaysTableAndSeed();
        const [result] = await db.query<ResultSetHeader>(
            `DELETE FROM dias_feriados WHERE id = ?`,
            [id]
        );
        return result.affectedRows > 0;
    }

    async seedHolidaysForYear(year: number): Promise<SeedHolidaysResult> {
        // Garantiza que la tabla exista
        await ensureHolidaysTableAndSeed();

        const holidays = getMexicanHolidaysForYear(year);
        let inserted = 0;

        for (const h of holidays) {
            const [res] = await db.query<ResultSetHeader>(
                `INSERT IGNORE INTO dias_feriados
                    (fecha, nombre, tipo, bloqueado, tipo_accion, costo_extra, porcentaje_extra, created_at, updated_at)
                 VALUES (?, ?, 'OFICIAL', 1, 'ALERTA', 0.00, 0.00, NOW(), NOW())`,
                [h.fecha, h.nombre]
            );
            inserted += Number(res.affectedRows) || 0;
        }

        const [countRows] = await db.query<RowDataPacket[]>(
            `SELECT COUNT(*) AS total FROM dias_feriados WHERE YEAR(fecha) = ?`,
            [year]
        );
        const totalForYear = Number(countRows?.[0]?.total) || 0;

        return { year, inserted, totalForYear };
    }

    // =========================================================================
    // POLICIES (politicas)
    // =========================================================================
    async findPolicies(includeInactive = false): Promise<PolicyRow[]> {
        const whereSql = includeInactive ? "" : "WHERE p.status = 1";
        const [rows] = await db.query<RowDataPacket[]>(
            `${POLICY_SELECT} ${whereSql} ORDER BY p.row_order ASC, p.id ASC`
        );
        return rows as PolicyRow[];
    }

    async findPolicyById(id: number): Promise<PolicyRow | null> {
        const [rows] = await db.query<RowDataPacket[]>(
            `${POLICY_SELECT} WHERE p.id = ? LIMIT 1`,
            [id]
        );
        return (rows?.[0] as PolicyRow) || null;
    }

    async createPolicy(data: CreatePolicyInput): Promise<PolicyRow> {
        let rowOrder = data.row_order;
        if (rowOrder === undefined || !Number.isInteger(rowOrder)) {
            const [maxRows] = await db.query<RowDataPacket[]>(
                `SELECT COALESCE(MAX(row_order), 0) AS maxOrder FROM politicas`
            );
            rowOrder = (Number(maxRows?.[0]?.maxOrder) || 0) + 1;
        }

        const typePoliticas = data.type_politicas || "Descripcion";
        const createdFor = data.created_for ?? null;

        const [result] = await db.query<ResultSetHeader>(
            `INSERT INTO politicas (politicas, type_politicas, row_order, created_for, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, 1, NOW(), NOW())`,
            [data.politicas, typePoliticas, rowOrder, createdFor]
        );

        const created = await this.findPolicyById(result.insertId);
        if (!created) {
            throw new Error("No se pudo recuperar la política creada");
        }
        return created;
    }

    async updatePolicy(id: number, data: UpdatePolicyInput): Promise<PolicyRow | null> {
        const existing = await this.findPolicyById(id);
        if (!existing) return null;

        const politicas = data.politicas !== undefined ? data.politicas : existing.politicas;
        const typePoliticas =
            data.type_politicas !== undefined ? data.type_politicas : existing.type_politicas;
        const rowOrder =
            data.row_order !== undefined ? Number(data.row_order) : Number(existing.row_order);
        const status = data.status !== undefined ? Number(data.status) : Number(existing.status);
        const createdFor =
            data.created_for !== undefined ? data.created_for : existing.created_for;

        await db.query<ResultSetHeader>(
            `UPDATE politicas
             SET politicas = ?,
                 type_politicas = ?,
                 row_order = ?,
                 status = ?,
                 created_for = ?,
                 updated_at = NOW()
             WHERE id = ?`,
            [politicas, typePoliticas, rowOrder, status, createdFor, id]
        );

        return this.findPolicyById(id);
    }

    async togglePolicyStatus(id: number): Promise<PolicyRow | null> {
        const existing = await this.findPolicyById(id);
        if (!existing) return null;

        const nextStatus = Number(existing.status) === 1 ? 0 : 1;
        await db.query<ResultSetHeader>(
            `UPDATE politicas SET status = ?, updated_at = NOW() WHERE id = ?`,
            [nextStatus, id]
        );

        return this.findPolicyById(id);
    }

    async deletePolicy(id: number, permanent = false): Promise<boolean> {
        const existing = await this.findPolicyById(id);
        if (!existing) return false;

        if (permanent) {
            const [result] = await db.query<ResultSetHeader>(
                `DELETE FROM politicas WHERE id = ?`,
                [id]
            );
            return result.affectedRows > 0;
        }

        const [result] = await db.query<ResultSetHeader>(
            `UPDATE politicas SET status = 0, updated_at = NOW() WHERE id = ?`,
            [id]
        );
        return result.affectedRows > 0;
    }

    async reorderPolicies(items: ReorderPolicyItem[]): Promise<void> {
        if (!items.length) return;
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();
            for (const item of items) {
                await conn.query<ResultSetHeader>(
                    `UPDATE politicas SET row_order = ?, updated_at = NOW() WHERE id = ?`,
                    [item.row_order, item.id]
                );
            }
            await conn.commit();
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    // =========================================================================
    // EVENT TYPES (tipo_evento)
    // =========================================================================
    async findEventTypes(includeInactive = true): Promise<EventTypeRow[]> {
        const whereSql = includeInactive ? "" : "WHERE status = 1";
        const [rows] = await db.query<RowDataPacket[]>(
            `${EVENT_TYPE_SELECT} ${whereSql} ORDER BY status DESC, evento ASC`
        );
        return rows as EventTypeRow[];
    }

    async findEventTypeById(id: number): Promise<EventTypeRow | null> {
        const [rows] = await db.query<RowDataPacket[]>(
            `${EVENT_TYPE_SELECT} WHERE id = ? LIMIT 1`,
            [id]
        );
        return (rows?.[0] as EventTypeRow) || null;
    }

    async createEventType(data: CreateEventTypeInput): Promise<EventTypeRow> {
        const [result] = await db.query<ResultSetHeader>(
            `INSERT INTO tipo_evento (evento, status, created_at, updated_at)
             VALUES (?, 1, NOW(), NOW())`,
            [data.evento]
        );
        const created = await this.findEventTypeById(result.insertId);
        if (!created) {
            throw new Error("No se pudo recuperar el tipo de evento creado");
        }
        return created;
    }

    async updateEventType(id: number, data: UpdateEventTypeInput): Promise<EventTypeRow | null> {
        const existing = await this.findEventTypeById(id);
        if (!existing) return null;

        const evento = data.evento !== undefined ? data.evento : existing.evento;
        const status = data.status !== undefined ? Number(data.status) : Number(existing.status);

        await db.query<ResultSetHeader>(
            `UPDATE tipo_evento SET evento = ?, status = ?, updated_at = NOW() WHERE id = ?`,
            [evento, status, id]
        );
        return this.findEventTypeById(id);
    }

    async toggleEventTypeStatus(id: number): Promise<EventTypeRow | null> {
        const existing = await this.findEventTypeById(id);
        if (!existing) return null;

        const nextStatus = Number(existing.status) === 1 ? 0 : 1;
        await db.query<ResultSetHeader>(
            `UPDATE tipo_evento SET status = ?, updated_at = NOW() WHERE id = ?`,
            [nextStatus, id]
        );
        return this.findEventTypeById(id);
    }

    async deleteEventType(id: number): Promise<boolean> {
        const existing = await this.findEventTypeById(id);
        if (!existing) return false;

        const [result] = await db.query<ResultSetHeader>(
            `UPDATE tipo_evento SET status = 0, updated_at = NOW() WHERE id = ?`,
            [id]
        );
        return result.affectedRows > 0;
    }
}
