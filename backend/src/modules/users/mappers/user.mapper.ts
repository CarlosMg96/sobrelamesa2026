import { UserDTO, UserRow } from "../interfaces/user.interface";

export const USER_TYPE_LABELS: Record<number, string> = {
    1: "Master",
    2: "Administrador",
    3: "Ventas",
    4: "Almacén",
    5: "STAFF",
    6: "Chofer",
    7: "Contabilidad",
};

export const VALID_USER_TYPES = Object.keys(USER_TYPE_LABELS).map(Number);

export function getUserTypeName(tipoUsuario: number): string {
    return USER_TYPE_LABELS[Number(tipoUsuario)] || "Sin Especificar";
}

function normalizeAreaId(rawArea: string | null | undefined): number | null {
    if (rawArea === null || rawArea === undefined) return null;
    const trimmed = String(rawArea).trim();
    if (!trimmed || trimmed === "0") return null;
    const parsed = Number(trimmed);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function toIsoOrNull(val: Date | string | null | undefined): string | null {
    if (!val) return null;
    if (val instanceof Date) {
        return Number.isNaN(val.getTime()) ? null : val.toISOString();
    }
    return String(val);
}

export function mapUserRowToDTO(row: UserRow): UserDTO {
    const tipoUsuario = Number(row.tipo_usuario);
    const areaId = normalizeAreaId(row.area);

    return {
        id: Number(row.id),
        name: String(row.name ?? "").trim(),
        email: String(row.email ?? "").trim(),
        tipo_usuario: tipoUsuario,
        roleName: getUserTypeName(tipoUsuario),
        area: areaId,
        areaName: row.area_name ? String(row.area_name).trim() : null,
        status: Number(row.status),
        hasAuthPassword: Boolean(Number(row.has_auth_password ?? 0)),
        permissionsCount: Number(row.permissions_count ?? 0),
        createdAt: toIsoOrNull(row.created_at),
        updatedAt: toIsoOrNull(row.updated_at),
    };
}
