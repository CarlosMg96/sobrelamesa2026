import { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../../../config/database";
import {
    AreaOption,
    CreateUserPersistence,
    PermissionRow,
    UpdateUserPersistence,
    UserListQuery,
    UserRow,
    UserSummaryDTO,
} from "../interfaces/user.interface";
import { UserRepository } from "./user.repository";

const BASE_USER_SELECT = `
    SELECT
        u.id,
        u.name,
        u.email,
        u.tipo_usuario,
        u.area,
        cp.categoria AS area_name,
        u.status,
        (CASE WHEN u.pwds IS NOT NULL AND u.pwds <> '' THEN 1 ELSE 0 END) AS has_auth_password,
        (SELECT COUNT(DISTINCT up.permission_id) FROM user_permissions up WHERE up.user_id = u.id) AS permissions_count,
        u.created_at,
        u.updated_at
    FROM users u
    LEFT JOIN categoria_producto cp
        ON cp.id = CASE
            WHEN u.area REGEXP '^[0-9]+$' AND CAST(u.area AS UNSIGNED) > 0
            THEN CAST(u.area AS UNSIGNED)
            ELSE NULL
        END
`;

export class UserRepositoryMySQL implements UserRepository {
    async findAll(query: UserListQuery): Promise<{ rows: UserRow[]; total: number }> {
        const whereClauses: string[] = [];
        const params: any[] = [];

        if (query.status === "1" || query.status === "0") {
            whereClauses.push("u.status = ?");
            params.push(Number(query.status));
        }

        if (query.tipo_usuario !== undefined && !Number.isNaN(query.tipo_usuario)) {
            whereClauses.push("u.tipo_usuario = ?");
            params.push(query.tipo_usuario);
        }

        if (query.search && query.search.trim().length > 0) {
            const pattern = `%${query.search.trim()}%`;
            whereClauses.push("(u.name LIKE ? OR u.email LIKE ? OR cp.categoria LIKE ?)");
            params.push(pattern, pattern, pattern);
        }

        const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

        const countSql = `
            SELECT COUNT(*) AS total
            FROM users u
            LEFT JOIN categoria_producto cp
                ON cp.id = CASE
                    WHEN u.area REGEXP '^[0-9]+$' AND CAST(u.area AS UNSIGNED) > 0
                    THEN CAST(u.area AS UNSIGNED)
                    ELSE NULL
                END
            ${whereSql}
        `;

        const [countRows] = await db.query<RowDataPacket[]>(countSql, params);
        const total = Number(countRows[0]?.total ?? 0);

        const offset = (query.page - 1) * query.limit;
        const dataSql = `
            ${BASE_USER_SELECT}
            ${whereSql}
            ORDER BY u.name ASC, u.id ASC
            LIMIT ? OFFSET ?
        `;

        const [rows] = await db.query<RowDataPacket[]>(dataSql, [...params, query.limit, offset]);

        return {
            rows: rows as UserRow[],
            total,
        };
    }

    async getSummary(): Promise<UserSummaryDTO> {
        const sql = `
            SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) AS active,
                SUM(CASE WHEN status = 0 THEN 1 ELSE 0 END) AS inactive,
                SUM(CASE WHEN status = 1 AND tipo_usuario IN (1, 2) THEN 1 ELSE 0 END) AS admins
            FROM users
        `;
        const [rows] = await db.query<RowDataPacket[]>(sql);
        const row = (rows[0] || {}) as Record<string, any>;
        return {
            total: Number(row.total ?? 0),
            active: Number(row.active ?? 0),
            inactive: Number(row.inactive ?? 0),
            admins: Number(row.admins ?? 0),
        };
    }

    async findById(id: number): Promise<UserRow | null> {
        const sql = `
            ${BASE_USER_SELECT}
            WHERE u.id = ?
            LIMIT 1
        `;
        const [rows] = await db.query<RowDataPacket[]>(sql, [id]);
        if (!rows.length) return null;
        return rows[0] as UserRow;
    }

    async findByEmail(email: string): Promise<{ id: number; email: string; status: number } | null> {
        const sql = `
            SELECT id, email, status
            FROM users
            WHERE LOWER(email) = LOWER(?)
            LIMIT 1
        `;
        const [rows] = await db.query<RowDataPacket[]>(sql, [email]);
        if (!rows.length) return null;
        return {
            id: Number(rows[0].id),
            email: String(rows[0].email),
            status: Number(rows[0].status),
        };
    }

    async getAreas(): Promise<AreaOption[]> {
        const sql = `
            SELECT id, categoria
            FROM categoria_producto
            WHERE status = 1
            ORDER BY categoria ASC
        `;
        const [rows] = await db.query<RowDataPacket[]>(sql);
        return rows.map((row) => ({
            id: Number(row.id),
            categoria: String(row.categoria ?? "").trim(),
        }));
    }

    async create(data: CreateUserPersistence): Promise<number> {
        const sql = `
            INSERT INTO users (name, email, pwd, password, tipo_usuario, pwds, area, status, created_at, updated_at)
            VALUES (?, ?, '', ?, ?, ?, ?, 1, NOW(), NOW())
        `;
        const [result] = await db.query<ResultSetHeader>(sql, [
            data.name,
            data.email,
            data.passwordHash,
            data.tipo_usuario,
            data.pwds,
            data.area,
        ]);
        return Number(result.insertId);
    }

    async update(id: number, data: UpdateUserPersistence): Promise<void> {
        const setClauses: string[] = [
            "name = ?",
            "email = ?",
            "tipo_usuario = ?",
            "area = ?",
            "updated_at = NOW()",
        ];
        const params: any[] = [data.name, data.email, data.tipo_usuario, data.area];

        if (data.passwordHash !== undefined) {
            setClauses.push("password = ?");
            params.push(data.passwordHash);
        }

        if (data.pwds !== undefined) {
            setClauses.push("pwds = ?");
            params.push(data.pwds);
        }

        if (data.status !== undefined) {
            setClauses.push("status = ?");
            params.push(data.status);
        }

        params.push(id);
        const sql = `UPDATE users SET ${setClauses.join(", ")} WHERE id = ?`;
        await db.query(sql, params);
    }

    async updateStatus(id: number, status: 0 | 1): Promise<void> {
        const sql = `
            UPDATE users
            SET status = ?, updated_at = NOW()
            WHERE id = ?
        `;
        await db.query(sql, [status, id]);
    }

    async hardDeleteInactiveUser(id: number): Promise<void> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();
            await conn.query("DELETE FROM user_permissions WHERE user_id = ?", [id]);
            await conn.query("DELETE FROM users WHERE id = ? AND status = 0", [id]);
            await conn.commit();
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    async getAllPermissions(): Promise<PermissionRow[]> {
        const sql = `
            SELECT id, name, status
            FROM permissions
            WHERE status = 1 OR status IS NULL
            ORDER BY id ASC
        `;
        const [rows] = await db.query<RowDataPacket[]>(sql);
        return rows.map((row) => ({
            id: Number(row.id),
            name: String(row.name ?? "").trim(),
            status: row.status !== null && row.status !== undefined ? Number(row.status) : null,
        }));
    }

    async getUserPermissionIds(userId: number): Promise<number[]> {
        const sql = `
            SELECT DISTINCT permission_id
            FROM user_permissions
            WHERE user_id = ?
        `;
        const [rows] = await db.query<RowDataPacket[]>(sql, [userId]);
        return rows.map((row) => Number(row.permission_id));
    }

    async addUserPermissions(userId: number, permissionIds: number[]): Promise<void> {
        if (!permissionIds.length) return;
        const existing = new Set(await this.getUserPermissionIds(userId));
        const toInsert = permissionIds.filter((pid) => !existing.has(pid));
        if (!toInsert.length) return;

        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();
            for (const permissionId of toInsert) {
                await conn.query(
                    `INSERT INTO user_permissions (user_id, permission_id, status, created_at, updated_at)
                     VALUES (?, ?, 1, NOW(), NOW())`,
                    [userId, permissionId]
                );
            }
            await conn.commit();
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    async removeUserPermissions(userId: number, permissionIds: number[]): Promise<void> {
        if (!permissionIds.length) return;
        const placeholders = permissionIds.map(() => "?").join(", ");
        const sql = `
            DELETE FROM user_permissions
            WHERE user_id = ? AND permission_id IN (${placeholders})
        `;
        await db.query(sql, [userId, ...permissionIds]);
    }

    async syncUserPermissions(userId: number, permissionIds: number[]): Promise<void> {
        const uniqueIds = Array.from(new Set(permissionIds));
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();
            await conn.query("DELETE FROM user_permissions WHERE user_id = ?", [userId]);
            for (const permissionId of uniqueIds) {
                await conn.query(
                    `INSERT INTO user_permissions (user_id, permission_id, status, created_at, updated_at)
                     VALUES (?, ?, 1, NOW(), NOW())`,
                    [userId, permissionId]
                );
            }
            await conn.commit();
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }
}
