import bcrypt from "bcryptjs";
import {
    AreaOption,
    CreateUserInput,
    PermissionRow,
    UpdateUserInput,
    UserDTO,
    UserListQuery,
    UserListResult,
    UserPermissionDTO,
} from "../interfaces/user.interface";
import { mapUserRowToDTO, VALID_USER_TYPES } from "../mappers/user.mapper";
import { UserRepository } from "../repository/user.repository";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class UserServiceError extends Error {
    constructor(message: string, public readonly statusCode: number = 400) {
        super(message);
        this.name = "UserServiceError";
    }
}

export class UserService {
    constructor(private readonly repo: UserRepository) {}

    private normalizeAreaForPersistence(rawArea: number | string | null | undefined): string | null {
        if (rawArea === null || rawArea === undefined || rawArea === "" || Number(rawArea) === 0) {
            return null;
        }
        const parsed = Number(rawArea);
        if (!Number.isInteger(parsed) || parsed < 0) {
            throw new UserServiceError("Área de trabajo inválida", 400);
        }
        return String(parsed);
    }

    private validateEmail(email: string): string {
        const normalized = String(email ?? "").trim();
        if (!normalized || !EMAIL_REGEX.test(normalized)) {
            throw new UserServiceError("Correo electrónico inválido", 400);
        }
        return normalized;
    }

    private validateTipoUsuario(tipoUsuario: number): number {
        const parsed = Number(tipoUsuario);
        if (!VALID_USER_TYPES.includes(parsed)) {
            throw new UserServiceError("Tipo de usuario inválido", 400);
        }
        return parsed;
    }

    private parsePermissionIds(rawIds: unknown): number[] {
        if (!Array.isArray(rawIds)) {
            throw new UserServiceError("Formato de permisos inválido", 400);
        }
        const ids: number[] = [];
        for (const item of rawIds) {
            const num = Number(item);
            if (!Number.isInteger(num) || num <= 0) {
                throw new UserServiceError("ID de permiso inválido", 400);
            }
            ids.push(num);
        }
        return Array.from(new Set(ids));
    }

    async listUsers(query: UserListQuery): Promise<UserListResult> {
        const safePage = Math.max(1, Number(query.page) || 1);
        const safeLimit = Math.min(100, Math.max(1, Number(query.limit) || 15));

        const [{ rows, total }, summary] = await Promise.all([
            this.repo.findAll({
                ...query,
                page: safePage,
                limit: safeLimit,
            }),
            this.repo.getSummary(),
        ]);

        const totalPages = Math.max(1, Math.ceil(total / safeLimit));

        return {
            users: rows.map(mapUserRowToDTO),
            pagination: {
                page: safePage,
                limit: safeLimit,
                total,
                totalPages,
            },
            summary,
        };
    }

    async getUserById(id: number): Promise<UserDTO> {
        const row = await this.repo.findById(id);
        if (!row) {
            throw new UserServiceError("Usuario no encontrado", 404);
        }
        return mapUserRowToDTO(row);
    }

    async getAreas(): Promise<AreaOption[]> {
        return this.repo.getAreas();
    }

    async createUser(input: CreateUserInput): Promise<UserDTO> {
        const name = String(input.name ?? "").trim();
        if (!name) {
            throw new UserServiceError("El nombre es obligatorio", 400);
        }

        const email = this.validateEmail(input.email);
        const tipoUsuario = this.validateTipoUsuario(input.tipo_usuario);
        const password = String(input.password ?? "").trim();
        if (!password || password.length < 4) {
            throw new UserServiceError("La contraseña es obligatoria (mínimo 4 caracteres)", 400);
        }

        const pwds = String(input.pwds ?? "").trim();
        const area = this.normalizeAreaForPersistence(input.area);

        const existing = await this.repo.findByEmail(email);
        if (existing) {
            if (existing.status === 1) {
                throw new UserServiceError("El correo electrónico ya está registrado", 409);
            }
            // Legacy behavior: if a soft-deleted user holds the email, remove it so it can be re-registered
            try {
                await this.repo.hardDeleteInactiveUser(existing.id);
            } catch {
                throw new UserServiceError(
                    "El correo pertenece a un usuario inactivo con registros asociados. Reactívalo en lugar de crear uno nuevo.",
                    409
                );
            }
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const createdId = await this.repo.create({
            name,
            email,
            passwordHash,
            tipo_usuario: tipoUsuario,
            pwds,
            area,
        });

        return this.getUserById(createdId);
    }

    async updateUser(id: number, input: UpdateUserInput): Promise<UserDTO> {
        const existingUser = await this.repo.findById(id);
        if (!existingUser) {
            throw new UserServiceError("Usuario no encontrado", 404);
        }

        const name = String(input.name ?? "").trim();
        if (!name) {
            throw new UserServiceError("El nombre es obligatorio", 400);
        }

        const email = this.validateEmail(input.email);
        const tipoUsuario = this.validateTipoUsuario(input.tipo_usuario);
        const area = this.normalizeAreaForPersistence(input.area);

        const emailOwner = await this.repo.findByEmail(email);
        if (emailOwner && emailOwner.id !== id) {
            throw new UserServiceError("El correo electrónico ya pertenece a otro usuario", 409);
        }

        let passwordHash: string | undefined;
        if (input.password !== undefined && String(input.password).trim().length > 0) {
            const rawPwd = String(input.password).trim();
            if (rawPwd.length < 4) {
                throw new UserServiceError("La contraseña debe tener al menos 4 caracteres", 400);
            }
            passwordHash = await bcrypt.hash(rawPwd, 10);
        }

        let pwds: string | undefined;
        if (input.pwds !== undefined && String(input.pwds).trim().length > 0) {
            pwds = String(input.pwds).trim();
        }

        let status: number | undefined;
        if (input.status !== undefined) {
            const parsedStatus = Number(input.status);
            if (parsedStatus !== 0 && parsedStatus !== 1) {
                throw new UserServiceError("Estatus inválido", 400);
            }
            status = parsedStatus;
        }

        await this.repo.update(id, {
            name,
            email,
            passwordHash,
            tipo_usuario: tipoUsuario,
            pwds,
            area,
            status,
        });

        return this.getUserById(id);
    }

    async updateUserStatus(id: number, status: 0 | 1, actorUserId?: number): Promise<UserDTO> {
        const existingUser = await this.repo.findById(id);
        if (!existingUser) {
            throw new UserServiceError("Usuario no encontrado", 404);
        }

        if (status === 0 && actorUserId && actorUserId === id) {
            throw new UserServiceError("No puedes desactivar tu propio usuario", 400);
        }

        await this.repo.updateStatus(id, status);
        return this.getUserById(id);
    }

    async softDeleteUser(id: number, actorUserId?: number): Promise<UserDTO> {
        return this.updateUserStatus(id, 0, actorUserId);
    }

    async getAllPermissions(): Promise<PermissionRow[]> {
        return this.repo.getAllPermissions();
    }

    async getUserPermissions(userId: number): Promise<UserPermissionDTO[]> {
        const user = await this.repo.findById(userId);
        if (!user) {
            throw new UserServiceError("Usuario no encontrado", 404);
        }

        const [allPermissions, grantedIds] = await Promise.all([
            this.repo.getAllPermissions(),
            this.repo.getUserPermissionIds(userId),
        ]);

        const grantedSet = new Set(grantedIds);
        return allPermissions.map((perm) => ({
            id: perm.id,
            name: perm.name,
            granted: grantedSet.has(perm.id),
        }));
    }

    async syncUserPermissions(userId: number, rawPermissionIds: unknown): Promise<UserPermissionDTO[]> {
        const user = await this.repo.findById(userId);
        if (!user) {
            throw new UserServiceError("Usuario no encontrado", 404);
        }

        const requestedIds = this.parsePermissionIds(rawPermissionIds);
        const allPermissions = await this.repo.getAllPermissions();
        const validIdsSet = new Set(allPermissions.map((p) => p.id));
        const filteredIds = requestedIds.filter((id) => validIdsSet.has(id));

        await this.repo.syncUserPermissions(userId, filteredIds);
        return this.getUserPermissions(userId);
    }

    async addUserPermissions(userId: number, rawPermissionIds: unknown): Promise<UserPermissionDTO[]> {
        const user = await this.repo.findById(userId);
        if (!user) {
            throw new UserServiceError("Usuario no encontrado", 404);
        }

        const requestedIds = this.parsePermissionIds(rawPermissionIds);
        const allPermissions = await this.repo.getAllPermissions();
        const validIdsSet = new Set(allPermissions.map((p) => p.id));
        const filteredIds = requestedIds.filter((id) => validIdsSet.has(id));

        await this.repo.addUserPermissions(userId, filteredIds);
        return this.getUserPermissions(userId);
    }

    async removeUserPermissions(userId: number, rawPermissionIds: unknown): Promise<UserPermissionDTO[]> {
        const user = await this.repo.findById(userId);
        if (!user) {
            throw new UserServiceError("Usuario no encontrado", 404);
        }

        const requestedIds = this.parsePermissionIds(rawPermissionIds);
        await this.repo.removeUserPermissions(userId, requestedIds);
        return this.getUserPermissions(userId);
    }
}
