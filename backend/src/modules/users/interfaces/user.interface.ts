export type UserStatusFilter = "1" | "0" | "all";

export interface UserRow {
    id: number;
    name: string;
    email: string;
    tipo_usuario: number;
    area: string | null;
    area_name?: string | null;
    status: number;
    has_auth_password?: number;
    permissions_count?: number;
    created_at: Date | string;
    updated_at: Date | string;
}

export interface UserDTO {
    id: number;
    name: string;
    email: string;
    tipo_usuario: number;
    roleName: string;
    area: number | null;
    areaName: string | null;
    status: number;
    hasAuthPassword: boolean;
    permissionsCount: number;
    createdAt: string | null;
    updatedAt: string | null;
}

export interface UserSummaryDTO {
    total: number;
    active: number;
    inactive: number;
    admins: number;
}

export interface UserPaginationDTO {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface UserListQuery {
    search?: string;
    tipo_usuario?: number;
    status?: UserStatusFilter;
    page: number;
    limit: number;
}

export interface UserListResult {
    users: UserDTO[];
    pagination: UserPaginationDTO;
    summary: UserSummaryDTO;
}

export interface CreateUserInput {
    name: string;
    email: string;
    password: string;
    tipo_usuario: number;
    pwds?: string;
    area?: number | string | null;
}

export interface UpdateUserInput {
    name: string;
    email: string;
    password?: string;
    tipo_usuario: number;
    pwds?: string;
    area?: number | string | null;
    status?: number;
}

export interface CreateUserPersistence {
    name: string;
    email: string;
    passwordHash: string;
    tipo_usuario: number;
    pwds: string;
    area: string | null;
}

export interface UpdateUserPersistence {
    name: string;
    email: string;
    passwordHash?: string;
    tipo_usuario: number;
    pwds?: string;
    area: string | null;
    status?: number;
}

export interface AreaOption {
    id: number;
    categoria: string;
}

export interface PermissionRow {
    id: number;
    name: string;
    status: number | null;
}

export interface UserPermissionDTO {
    id: number;
    name: string;
    granted: boolean;
}
