import fs from "fs";
import path from "path";
import { RowDataPacket } from "mysql2";
import { db } from "../../../config/database";
import {
    IncomeStatus,
    IncomeType,
    StatusDeposito,
    StatusPago,
} from "../../../constants/status_events";
import {
    CreateIncomeDTO,
    IncomeActionResult,
    IncomeDetailResponse,
    IncomeItem,
    IncomeListFilters,
    IncomeListResponse,
    IncomeSummary,
    UpdateIncomeDTO,
} from "../interfaces/income.interface";
import {
    INCOME_COMPROBANTES_DIR,
    IncomeMapper,
} from "../mappers/income.mapper";
import { IncomeRepository } from "./income.repository";

const BASE_FROM_JOIN = `
    FROM ingreso_evento ie
    LEFT JOIN evento e ON e.id = ie.evento_id
    LEFT JOIN persona_fisica cliente ON cliente.id = e.cliente_id
    LEFT JOIN empresas emp ON emp.id = cliente.empresa_id
    LEFT JOIN users u ON u.id = e.agente_id
    LEFT JOIN tipo_evento te ON te.id = e.tipo_evento
`;

const BASE_SELECT_COLUMNS = `
    ie.id,
    ie.evento_id,
    ie.importe_real,
    ie.importe,
    ie.fecha,
    ie.fecha_devolucion,
    ie.forma_pago,
    ie.comprobante,
    ie.concepto,
    ie.num_factura,
    ie.tipo_ingreso,
    ie.status,
    ie.created_at,
    ie.updated_at,
    cliente.full_name AS cliente,
    cliente.num_tel,
    cliente.email,
    emp.empresa,
    u.name AS agente,
    te.evento AS evento
`;

const SAFE_IMPORTE_REAL_EXPR = `
    CASE
        WHEN TRIM(COALESCE(ie.importe_real, '')) REGEXP '^-?[0-9]+(\\.[0-9]+)?$'
        THEN CAST(TRIM(ie.importe_real) AS DECIMAL(14,2))
        WHEN TRIM(COALESCE(ie.importe, '')) REGEXP '^-?[0-9]+(\\.[0-9]+)?$'
        THEN CAST(TRIM(ie.importe) AS DECIMAL(14,2))
        ELSE 0
    END
`;

const SAFE_IMPORTE_EXPR = `
    CASE
        WHEN TRIM(COALESCE(ie.importe, '')) REGEXP '^-?[0-9]+(\\.[0-9]+)?$'
        THEN CAST(TRIM(ie.importe) AS DECIMAL(14,2))
        ELSE 0
    END
`;

export class IncomeRepositoryMySQL implements IncomeRepository {
    private buildWhereClause(filters: IncomeListFilters): {
        whereSql: string;
        params: any[];
    } {
        const conditions: string[] = [];
        const params: any[] = [];

        if (filters.eventoId && Number.isFinite(filters.eventoId) && filters.eventoId > 0) {
            conditions.push(`ie.evento_id = ?`);
            params.push(filters.eventoId);
        }

        const search = filters.search ? filters.search.trim() : "";
        if (search !== "") {
            const cleanedNumeric = search.replace(/^#/, "");
            if (/^\d+$/.test(cleanedNumeric)) {
                const numVal = Number(cleanedNumeric);
                conditions.push(`(ie.id = ? OR ie.evento_id = ? OR ie.num_factura LIKE ?)`);
                params.push(numVal, numVal, `%${search}%`);
            } else {
                const like = `%${search}%`;
                conditions.push(
                    `(cliente.full_name LIKE ? OR ie.concepto LIKE ? OR emp.empresa LIKE ? OR u.name LIKE ? OR ie.num_factura LIKE ?)`
                );
                params.push(like, like, like, like, like);
            }
        }

        const status = filters.status ? String(filters.status).trim().toLowerCase() : "";
        if (status !== "" && status !== "all" && status !== "-1") {
            if (status === "approved" || status === String(IncomeStatus.Autorizado)) {
                conditions.push(`ie.status = ?`);
                params.push(IncomeStatus.Autorizado);
            } else if (status === "rejected" || status === String(IncomeStatus.NoAutorizado)) {
                conditions.push(`ie.status = ?`);
                params.push(IncomeStatus.NoAutorizado);
            } else if (status === "pending") {
                conditions.push(`ie.status IN (?, ?)`);
                params.push(IncomeStatus.StandBy, IncomeStatus.Ingresado);
            } else if (status === String(IncomeStatus.StandBy)) {
                conditions.push(`ie.status = ?`);
                params.push(IncomeStatus.StandBy);
            } else if (status === String(IncomeStatus.Ingresado)) {
                conditions.push(`ie.status = ?`);
                params.push(IncomeStatus.Ingresado);
            }
        }

        const formaPago = filters.formaPago !== undefined ? String(filters.formaPago).trim() : "";
        if (formaPago !== "" && formaPago !== "all" && formaPago !== "-1") {
            const parsedForma = Number(formaPago);
            if (Number.isInteger(parsedForma) && parsedForma >= 0) {
                conditions.push(`ie.forma_pago = ?`);
                params.push(parsedForma);
            }
        }

        const tipoIngreso = filters.tipoIngreso ? String(filters.tipoIngreso).trim() : "";
        if (tipoIngreso !== "" && tipoIngreso !== "all" && tipoIngreso !== "-1") {
            conditions.push(`ie.tipo_ingreso = ?`);
            params.push(tipoIngreso);
        }

        const startDate = filters.startDate ? filters.startDate.trim() : "";
        const endDate = filters.endDate ? filters.endDate.trim() : "";
        if (startDate !== "" && endDate !== "") {
            if (filters.dateField === "fecha") {
                conditions.push(`LEFT(ie.fecha, 10) BETWEEN ? AND ?`);
                params.push(startDate, endDate);
            } else {
                conditions.push(`ie.created_at BETWEEN ? AND ?`);
                params.push(`${startDate} 00:00:00`, `${endDate} 23:59:59`);
            }
        } else if (startDate !== "") {
            if (filters.dateField === "fecha") {
                conditions.push(`LEFT(ie.fecha, 10) >= ?`);
                params.push(startDate);
            } else {
                conditions.push(`ie.created_at >= ?`);
                params.push(`${startDate} 00:00:00`);
            }
        } else if (endDate !== "") {
            if (filters.dateField === "fecha") {
                conditions.push(`LEFT(ie.fecha, 10) <= ?`);
                params.push(endDate);
            } else {
                conditions.push(`ie.created_at <= ?`);
                params.push(`${endDate} 23:59:59`);
            }
        }

        const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
        return { whereSql, params };
    }

    private async attachLatestHistory(rows: any[]): Promise<IncomeItem[]> {
        if (!rows.length) return [];

        const ids = rows.map((r) => Number(r.id));
        const placeholders = ids.map(() => "?").join(",");

        const [latestRows] = await db.query<RowDataPacket[]>(
            `SELECT h.ingreso_evento_id, h.accion, h.created_at, u.name AS usuario_name
             FROM historial_ingreso_evento h
             INNER JOIN (
                 SELECT ingreso_evento_id, MAX(id) AS max_id
                 FROM historial_ingreso_evento
                 WHERE ingreso_evento_id IN (${placeholders})
                 GROUP BY ingreso_evento_id
             ) latest ON latest.max_id = h.id
             LEFT JOIN users u ON u.id = h.usuario_id`,
            ids
        );

        const historyMap = new Map<number, any>();
        for (const h of latestRows) {
            historyMap.set(Number(h.ingreso_evento_id), h);
        }

        return rows.map((row) => {
            const latest = historyMap.get(Number(row.id));
            return IncomeMapper.toDomain({
                ...row,
                ultima_accion: latest?.accion ?? null,
                fecha_ultima_accion: latest?.created_at ?? null,
                usuario_ultima_accion: latest?.usuario_name ?? null,
            });
        });
    }

    private saveEvidenceBase64(
        ingresoId: number,
        base64Data?: string,
        originalFilename?: string
    ): string {
        if (!base64Data || typeof base64Data !== "string") return "";
        try {
            let ext = "png";
            let rawBase64 = base64Data;
            const dataUrlMatch = base64Data.match(/^data:([^;]+);base64,(.+)$/);
            if (dataUrlMatch) {
                const mime = dataUrlMatch[1].toLowerCase();
                rawBase64 = dataUrlMatch[2];
                if (mime.includes("pdf")) ext = "pdf";
                else if (mime.includes("jpeg") || mime.includes("jpg")) ext = "jpg";
                else if (mime.includes("webp")) ext = "webp";
                else if (mime.includes("png")) ext = "png";
            } else if (originalFilename && originalFilename.includes(".")) {
                ext =
                    originalFilename
                        .split(".")
                        .pop()
                        ?.toLowerCase()
                        .replace(/[^a-z0-9]/g, "") || "png";
            }

            fs.mkdirSync(INCOME_COMPROBANTES_DIR, { recursive: true });
            const filename = `${ingresoId}.${ext}`;
            const filePath = path.join(INCOME_COMPROBANTES_DIR, filename);
            fs.writeFileSync(filePath, Buffer.from(rawBase64, "base64"));
            return filename;
        } catch (err) {
            console.error("Error saving income evidence file:", err);
            return "";
        }
    }

    private formatDateYMD(raw?: string | null): string {
        if (!raw || !String(raw).trim()) {
            const now = new Date();
            return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
                now.getDate()
            ).padStart(2, "0")}`;
        }
        return String(raw).trim().slice(0, 10);
    }

    async list(filters: IncomeListFilters): Promise<IncomeListResponse> {
        const pageNumber = Math.max(1, Number(filters.pageNumber) || 1);
        const pageLength = Math.min(200, Math.max(1, Number(filters.pageLength) || 10));
        const offset = (pageNumber - 1) * pageLength;
        const orderDir = filters.orderBy === "ASC" ? "ASC" : "DESC";

        const { whereSql, params } = this.buildWhereClause(filters);

        const summarySql = `
            SELECT
                COUNT(*) AS total_records,
                COALESCE(SUM(${SAFE_IMPORTE_REAL_EXPR}), 0) AS total_importe_real,
                COALESCE(SUM(${SAFE_IMPORTE_EXPR}), 0) AS total_importe,
                COALESCE(SUM(CASE WHEN ie.status = ${IncomeStatus.Autorizado} THEN ${SAFE_IMPORTE_REAL_EXPR} ELSE 0 END), 0) AS total_aprobado,
                SUM(CASE WHEN ie.status = ${IncomeStatus.Autorizado} THEN 1 ELSE 0 END) AS count_aprobado,
                COALESCE(SUM(CASE WHEN ie.status IN (${IncomeStatus.StandBy}, ${IncomeStatus.Ingresado}) THEN ${SAFE_IMPORTE_REAL_EXPR} ELSE 0 END), 0) AS total_pendiente,
                SUM(CASE WHEN ie.status IN (${IncomeStatus.StandBy}, ${IncomeStatus.Ingresado}) THEN 1 ELSE 0 END) AS count_pendiente,
                COALESCE(SUM(CASE WHEN ie.status = ${IncomeStatus.NoAutorizado} THEN ${SAFE_IMPORTE_REAL_EXPR} ELSE 0 END), 0) AS total_rechazado,
                SUM(CASE WHEN ie.status = ${IncomeStatus.NoAutorizado} THEN 1 ELSE 0 END) AS count_rechazado,
                COALESCE(SUM(CASE WHEN ie.tipo_ingreso = 'Abono' THEN ${SAFE_IMPORTE_REAL_EXPR} ELSE 0 END), 0) AS total_abonos,
                COALESCE(SUM(CASE WHEN ie.tipo_ingreso = 'Deposito' THEN ${SAFE_IMPORTE_REAL_EXPR} ELSE 0 END), 0) AS total_depositos,
                COALESCE(SUM(CASE WHEN ie.tipo_ingreso = 'Devolucion' THEN ${SAFE_IMPORTE_REAL_EXPR} ELSE 0 END), 0) AS total_devoluciones,
                COALESCE(SUM(CASE WHEN ie.tipo_ingreso = 'Deuda' THEN ${SAFE_IMPORTE_REAL_EXPR} ELSE 0 END), 0) AS total_deudas
            ${BASE_FROM_JOIN}
            ${whereSql}
        `;

        const dataSql = `
            SELECT ${BASE_SELECT_COLUMNS}
            ${BASE_FROM_JOIN}
            ${whereSql}
            ORDER BY ie.id ${orderDir}
            LIMIT ? OFFSET ?
        `;

        const [[summaryRows], [dataRows]] = await Promise.all([
            db.query<RowDataPacket[]>(summarySql, params),
            db.query<RowDataPacket[]>(dataSql, [...params, pageLength, offset]),
        ]);

        const rawSummary: any = summaryRows[0] || {};
        const total = Number(rawSummary.total_records) || 0;
        const summary: IncomeSummary = {
            total_records: total,
            total_importe_real: Number(rawSummary.total_importe_real) || 0,
            total_importe: Number(rawSummary.total_importe) || 0,
            total_aprobado: Number(rawSummary.total_aprobado) || 0,
            count_aprobado: Number(rawSummary.count_aprobado) || 0,
            total_pendiente: Number(rawSummary.total_pendiente) || 0,
            count_pendiente: Number(rawSummary.count_pendiente) || 0,
            total_rechazado: Number(rawSummary.total_rechazado) || 0,
            count_rechazado: Number(rawSummary.count_rechazado) || 0,
            total_abonos: Number(rawSummary.total_abonos) || 0,
            total_depositos: Number(rawSummary.total_depositos) || 0,
            total_devoluciones: Number(rawSummary.total_devoluciones) || 0,
            total_deudas: Number(rawSummary.total_deudas) || 0,
        };

        const items = await this.attachLatestHistory(dataRows);
        const totalPages = Math.max(1, Math.ceil(total / pageLength));

        return {
            items,
            pagination: {
                total,
                current_page: pageNumber,
                per_page: pageLength,
                total_pages: totalPages,
            },
            summary,
        };
    }

    async listForExport(filters: IncomeListFilters): Promise<IncomeItem[]> {
        const orderDir = filters.orderBy === "ASC" ? "ASC" : "DESC";
        const { whereSql, params } = this.buildWhereClause(filters);

        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT ${BASE_SELECT_COLUMNS}
             ${BASE_FROM_JOIN}
             ${whereSql}
             ORDER BY ie.id ${orderDir}
             LIMIT 10000`,
            params
        );

        return this.attachLatestHistory(rows);
    }

    async getById(id: number): Promise<IncomeDetailResponse | null> {
        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT ${BASE_SELECT_COLUMNS},
                    e.status_pago AS event_status_pago,
                    e.status_deposito AS event_status_deposito,
                    e.deposito AS event_deposito
             ${BASE_FROM_JOIN}
             WHERE ie.id = ?
             LIMIT 1`,
            [id]
        );

        if (!rows.length) return null;

        const [historyRows] = await db.query<RowDataPacket[]>(
            `SELECT h.id, h.ingreso_evento_id, h.usuario_id, h.accion, h.status, h.created_at,
                    u.name AS usuario_name
             FROM historial_ingreso_evento h
             LEFT JOIN users u ON u.id = h.usuario_id
             WHERE h.ingreso_evento_id = ?
             ORDER BY h.id DESC`,
            [id]
        );

        const row = rows[0];
        const latest = historyRows[0];
        const income = IncomeMapper.toDomain({
            ...row,
            ultima_accion: latest?.accion ?? null,
            fecha_ultima_accion: latest?.created_at ?? null,
            usuario_ultima_accion: latest?.usuario_name ?? null,
        });

        return {
            income,
            history: historyRows.map((h) => IncomeMapper.toHistoryDomain(h)),
            event_status_pago: row.event_status_pago !== null ? Number(row.event_status_pago) : null,
            event_status_deposito:
                row.event_status_deposito !== null ? Number(row.event_status_deposito) : null,
            event_deposito: row.event_deposito !== null ? Number(row.event_deposito) : null,
        };
    }

    async create(dto: CreateIncomeDTO, userId: number): Promise<IncomeActionResult> {
        const conn = await db.getConnection();
        await conn.beginTransaction();

        try {
            const [eventRows] = await conn.query<RowDataPacket[]>(
                `SELECT id, status_pago, status_deposito, deposito FROM evento WHERE id = ? LIMIT 1`,
                [dto.evento_id]
            );
            if (!eventRows.length) {
                await conn.rollback();
                return {
                    ok: false,
                    message: `No se encontró el evento #${dto.evento_id}`,
                };
            }

            const paymentDate = this.formatDateYMD(dto.fecha);
            const returnDate =
                dto.tipo_ingreso === IncomeType.Deposito ||
                dto.tipo_ingreso === IncomeType.Devolucion
                    ? dto.fecha_devolucion
                        ? this.formatDateYMD(dto.fecha_devolucion)
                        : null
                    : null;

            const status =
                dto.tipo_ingreso === IncomeType.Devolucion
                    ? IncomeStatus.Autorizado
                    : IncomeStatus.StandBy;

            const importeReal =
                dto.importe_real !== undefined &&
                dto.importe_real !== null &&
                Number.isFinite(Number(dto.importe_real))
                    ? Number(dto.importe_real)
                    : Number(dto.importe);

            const formaPagoInt = Number(dto.forma_pago) || 0;
            const conceptoStr = String(dto.concepto || "").trim().slice(0, 45);
            const numFacturaStr = String(dto.num_factura || "0").trim().slice(0, 50) || "0";

            const [insertRes]: any = await conn.query(
                `INSERT INTO ingreso_evento (
                    importe_real, importe, fecha, fecha_devolucion, forma_pago,
                    comprobante, concepto, num_factura, evento_id, tipo_ingreso, status,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
                [
                    String(importeReal),
                    String(dto.importe),
                    paymentDate,
                    returnDate,
                    formaPagoInt,
                    "",
                    conceptoStr,
                    numFacturaStr,
                    dto.evento_id,
                    dto.tipo_ingreso,
                    status,
                ]
            );

            const ingresoId = Number(insertRes.insertId);

            if (dto.evidenceBase64) {
                const evidenceName = this.saveEvidenceBase64(
                    ingresoId,
                    dto.evidenceBase64,
                    dto.evidenceFilename
                );
                if (evidenceName) {
                    await conn.query(
                        `UPDATE ingreso_evento SET comprobante = ? WHERE id = ?`,
                        [evidenceName.slice(0, 45), ingresoId]
                    );
                }
            }

            if (
                dto.deposito !== undefined &&
                dto.deposito !== null &&
                Number.isFinite(Number(dto.deposito))
            ) {
                await conn.query(
                    `UPDATE evento SET deposito = ?, updated_at = NOW() WHERE id = ?`,
                    [Number(dto.deposito), dto.evento_id]
                );
            }

            if (dto.tipo_ingreso === IncomeType.Devolucion) {
                await conn.query(
                    `UPDATE evento SET status_deposito = ?, updated_at = NOW() WHERE id = ?`,
                    [StatusDeposito.Devuelto, dto.evento_id]
                );
            }

            const actionLabel =
                dto.tipo_ingreso === IncomeType.Devolucion
                    ? "Devolución autorizada automáticamente"
                    : "Pago Ingresado";

            await conn.query(
                `INSERT INTO historial_ingreso_evento (ingreso_evento_id, usuario_id, accion, status)
                 VALUES (?, ?, ?, 1)`,
                [ingresoId, userId || 0, actionLabel]
            );

            await conn.commit();

            const created = await this.getById(ingresoId);
            return {
                ok: true,
                message: `Ingreso con folio 00${ingresoId} registrado con éxito`,
                income: created?.income ?? null,
            };
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    async update(id: number, dto: UpdateIncomeDTO, userId: number): Promise<IncomeActionResult> {
        const conn = await db.getConnection();
        await conn.beginTransaction();

        try {
            const [rows] = await conn.query<RowDataPacket[]>(
                `SELECT * FROM ingreso_evento WHERE id = ? LIMIT 1`,
                [id]
            );
            if (!rows.length) {
                await conn.rollback();
                return {
                    ok: false,
                    message: `No se encontró el ingreso con folio ${id}`,
                };
            }

            const existing = rows[0];
            const fields: string[] = [];
            const params: any[] = [];

            if (dto.importe !== undefined) {
                fields.push(`importe = ?`);
                params.push(String(dto.importe));
            }
            if (dto.importe_real !== undefined && dto.importe_real !== null) {
                fields.push(`importe_real = ?`);
                params.push(String(dto.importe_real));
            }
            if (dto.fecha !== undefined) {
                fields.push(`fecha = ?`);
                params.push(this.formatDateYMD(dto.fecha));
            }
            if (dto.fecha_devolucion !== undefined) {
                fields.push(`fecha_devolucion = ?`);
                params.push(
                    dto.fecha_devolucion ? this.formatDateYMD(dto.fecha_devolucion) : null
                );
            }
            if (dto.forma_pago !== undefined) {
                fields.push(`forma_pago = ?`);
                params.push(Number(dto.forma_pago) || 0);
            }
            if (dto.concepto !== undefined) {
                fields.push(`concepto = ?`);
                params.push(String(dto.concepto).trim().slice(0, 45));
            }
            if (dto.num_factura !== undefined) {
                fields.push(`num_factura = ?`);
                params.push(String(dto.num_factura || "0").trim().slice(0, 50) || "0");
            }
            if (dto.tipo_ingreso !== undefined) {
                fields.push(`tipo_ingreso = ?`);
                params.push(dto.tipo_ingreso);
            }

            if (dto.evidenceBase64) {
                const evidenceName = this.saveEvidenceBase64(
                    id,
                    dto.evidenceBase64,
                    dto.evidenceFilename
                );
                if (evidenceName) {
                    fields.push(`comprobante = ?`);
                    params.push(evidenceName.slice(0, 45));
                }
            }

            if (fields.length > 0) {
                fields.push(`updated_at = NOW()`);
                params.push(id);
                await conn.query(
                    `UPDATE ingreso_evento SET ${fields.join(", ")} WHERE id = ?`,
                    params
                );

                await conn.query(
                    `INSERT INTO historial_ingreso_evento (ingreso_evento_id, usuario_id, accion, status)
                     VALUES (?, ?, ?, 1)`,
                    [id, userId || 0, "Ingreso editado"]
                );
            }

            await conn.commit();

            const updated = await this.getById(id);
            return {
                ok: true,
                message: `El ingreso con folio ${existing.id} ha sido actualizado con éxito`,
                income: updated?.income ?? null,
            };
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    async authorize(id: number, userId: number): Promise<IncomeActionResult> {
        const conn = await db.getConnection();
        await conn.beginTransaction();

        try {
            const [rows] = await conn.query<RowDataPacket[]>(
                `SELECT * FROM ingreso_evento WHERE id = ? LIMIT 1`,
                [id]
            );
            if (!rows.length) {
                await conn.rollback();
                return {
                    ok: false,
                    message: `No se encontró el ingreso con folio ${id}`,
                };
            }

            const ingreso = rows[0];
            const [eventRows] = await conn.query<RowDataPacket[]>(
                `SELECT id, status_pago, status_deposito FROM evento WHERE id = ? LIMIT 1`,
                [ingreso.evento_id]
            );
            if (!eventRows.length) {
                await conn.rollback();
                return {
                    ok: false,
                    message: `No se encontró el evento #${ingreso.evento_id} asociado al ingreso`,
                };
            }

            const evento = eventRows[0];

            await conn.query(
                `UPDATE ingreso_evento SET status = ?, updated_at = NOW() WHERE id = ?`,
                [IncomeStatus.Autorizado, id]
            );

            await conn.query(
                `INSERT INTO historial_ingreso_evento (ingreso_evento_id, usuario_id, accion, status)
                 VALUES (?, ?, ?, 1)`,
                [id, userId || 0, "Aprobado"]
            );

            // Lógica fiel al legacy autorizar_ingreso:
            // Si es Abono y evento.status_pago != Pagado (1) -> Anticipo (3)
            // Si es Deposito y evento.status_deposito != Pagado (1) -> Anticipo (2)
            if (ingreso.tipo_ingreso === IncomeType.Abono) {
                if (Number(evento.status_pago) !== StatusPago.Pagado) {
                    await conn.query(
                        `UPDATE evento SET status_pago = ?, updated_at = NOW() WHERE id = ?`,
                        [StatusPago.Anticipo, ingreso.evento_id]
                    );
                }
            } else if (ingreso.tipo_ingreso === IncomeType.Deposito) {
                if (Number(evento.status_deposito) !== StatusDeposito.Pagado) {
                    await conn.query(
                        `UPDATE evento SET status_deposito = ?, updated_at = NOW() WHERE id = ?`,
                        [StatusDeposito.Anticipo, ingreso.evento_id]
                    );
                }
            }

            await conn.commit();

            const updated = await this.getById(id);
            return {
                ok: true,
                message: `El ingreso con folio ${id} ha sido autorizado con éxito`,
                income: updated?.income ?? null,
            };
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    async reject(id: number, userId: number, reason?: string): Promise<IncomeActionResult> {
        const conn = await db.getConnection();
        await conn.beginTransaction();

        try {
            const [rows] = await conn.query<RowDataPacket[]>(
                `SELECT * FROM ingreso_evento WHERE id = ? LIMIT 1`,
                [id]
            );
            if (!rows.length) {
                await conn.rollback();
                return {
                    ok: false,
                    message: `No se encontró el ingreso con folio ${id}`,
                };
            }

            await conn.query(
                `UPDATE ingreso_evento SET status = ?, updated_at = NOW() WHERE id = ?`,
                [IncomeStatus.NoAutorizado, id]
            );

            const accion = reason && reason.trim()
                ? `Rechazado: ${reason.trim()}`.slice(0, 255)
                : "Rechazado";

            await conn.query(
                `INSERT INTO historial_ingreso_evento (ingreso_evento_id, usuario_id, accion, status)
                 VALUES (?, ?, ?, 1)`,
                [id, userId || 0, accion]
            );

            await conn.commit();

            const updated = await this.getById(id);
            return {
                ok: true,
                message: `El ingreso con folio ${id} ha sido rechazado con éxito`,
                income: updated?.income ?? null,
            };
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    async changeStatus(
        id: number,
        status: IncomeStatus,
        userId: number
    ): Promise<IncomeActionResult> {
        if (status === IncomeStatus.Autorizado) {
            return this.authorize(id, userId);
        }
        if (status === IncomeStatus.NoAutorizado) {
            return this.reject(id, userId);
        }

        const conn = await db.getConnection();
        await conn.beginTransaction();

        try {
            const [rows] = await conn.query<RowDataPacket[]>(
                `SELECT * FROM ingreso_evento WHERE id = ? LIMIT 1`,
                [id]
            );
            if (!rows.length) {
                await conn.rollback();
                return {
                    ok: false,
                    message: `No se encontró el ingreso con folio ${id}`,
                };
            }

            await conn.query(
                `UPDATE ingreso_evento SET status = ?, updated_at = NOW() WHERE id = ?`,
                [status, id]
            );

            const accion =
                status === IncomeStatus.StandBy
                    ? "Puesto en espera"
                    : "Marcado como ingresado";

            await conn.query(
                `INSERT INTO historial_ingreso_evento (ingreso_evento_id, usuario_id, accion, status)
                 VALUES (?, ?, ?, 1)`,
                [id, userId || 0, accion]
            );

            await conn.commit();

            const updated = await this.getById(id);
            return {
                ok: true,
                message: `Estatus del ingreso ${id} actualizado con éxito`,
                income: updated?.income ?? null,
            };
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    async delete(id: number, userId: number): Promise<IncomeActionResult> {
        const conn = await db.getConnection();
        await conn.beginTransaction();

        try {
            const [rows] = await conn.query<RowDataPacket[]>(
                `SELECT * FROM ingreso_evento WHERE id = ? LIMIT 1`,
                [id]
            );
            if (!rows.length) {
                await conn.rollback();
                return {
                    ok: false,
                    message: `No se encontró el ingreso con folio ${id}`,
                };
            }

            const ingreso = rows[0];
            if (Number(ingreso.status) === IncomeStatus.Autorizado) {
                await conn.rollback();
                return {
                    ok: false,
                    message: `El ingreso con folio ${id} no se pudo eliminar ya que se encuentra autorizado`,
                    income: IncomeMapper.toDomain(ingreso),
                };
            }

            await conn.query(`DELETE FROM ingreso_evento WHERE id = ?`, [id]);

            await conn.query(
                `INSERT INTO historial_ingreso_evento (ingreso_evento_id, usuario_id, accion, status)
                 VALUES (?, ?, ?, 1)`,
                [id, userId || 0, "Eliminado"]
            );

            await conn.commit();

            return {
                ok: true,
                message: `El ingreso con folio ${id} ha sido eliminado con éxito`,
                income: IncomeMapper.toDomain(ingreso),
            };
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }
}
