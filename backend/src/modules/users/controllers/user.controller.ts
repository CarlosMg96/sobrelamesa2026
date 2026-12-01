import { Request, Response } from "express";
import { sendResponse } from "../../../core/response";
import { UserStatusFilter } from "../interfaces/user.interface";
import { UserService, UserServiceError } from "../services/user.service";

export class UserController {
    constructor(private readonly service: UserService) {}

    private handleError(res: Response, error: unknown, fallbackMessage: string) {
        if (error instanceof UserServiceError) {
            return sendResponse(res, error.statusCode, error.message);
        }
        console.error(fallbackMessage, error);
        return sendResponse(res, 500, fallbackMessage);
    }

    private parseId(raw: unknown): number | null {
        const parsed = Number(raw);
        return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
    }

    async listUsers(req: Request, res: Response) {
        try {
            const search = req.query.search ? String(req.query.search) : undefined;

            let tipoUsuario: number | undefined;
            if (req.query.tipo_usuario !== undefined && String(req.query.tipo_usuario).trim() !== "") {
                const parsed = Number(req.query.tipo_usuario);
                if (!Number.isNaN(parsed)) {
                    tipoUsuario = parsed;
                }
            }

            const rawStatus = req.query.status !== undefined ? String(req.query.status) : "1";
            const status: UserStatusFilter =
                rawStatus === "0" || rawStatus === "1" || rawStatus === "all" ? rawStatus : "1";

            const page = Number(req.query.page) || 1;
            const limit = Number(req.query.limit) || 15;

            const result = await this.service.listUsers({
                search,
                tipo_usuario: tipoUsuario,
                status,
                page,
                limit,
            });

            return sendResponse(res, 200, "Listado de usuarios", result);
        } catch (error) {
            return this.handleError(res, error, "Error obteniendo usuarios");
        }
    }

    async getUserById(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de usuario inválido");
            }
            const user = await this.service.getUserById(id);
            return sendResponse(res, 200, "Detalle de usuario", { user });
        } catch (error) {
            return this.handleError(res, error, "Error obteniendo usuario");
        }
    }

    async getAreas(_req: Request, res: Response) {
        try {
            const areas = await this.service.getAreas();
            return sendResponse(res, 200, "Áreas disponibles", { areas });
        } catch (error) {
            return this.handleError(res, error, "Error obteniendo áreas");
        }
    }

    async createUser(req: Request, res: Response) {
        try {
            const { name, email, password, pwd, tipo_usuario, pwds, area } = req.body || {};
            const user = await this.service.createUser({
                name,
                email,
                password: password ?? pwd,
                tipo_usuario: Number(tipo_usuario),
                pwds,
                area,
            });
            return sendResponse(res, 201, "Personal registrado con éxito", { user });
        } catch (error) {
            return this.handleError(res, error, "Error creando usuario");
        }
    }

    async updateUser(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de usuario inválido");
            }
            const { name, email, password, pwd, tipo_usuario, pwds, area, status } = req.body || {};
            const user = await this.service.updateUser(id, {
                name,
                email,
                password: password ?? pwd,
                tipo_usuario: Number(tipo_usuario),
                pwds,
                area,
                status,
            });
            return sendResponse(res, 200, "Personal actualizado con éxito", { user });
        } catch (error) {
            return this.handleError(res, error, "Error actualizando usuario");
        }
    }

    async toggleUserStatus(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de usuario inválido");
            }
            const rawStatus = req.body?.status;
            const status = Number(rawStatus);
            if (status !== 0 && status !== 1) {
                return sendResponse(res, 400, "El estatus debe ser 0 o 1");
            }
            const actorUserId = (req as any).user?.id ? Number((req as any).user.id) : undefined;
            const user = await this.service.updateUserStatus(id, status as 0 | 1, actorUserId);
            const message = status === 1 ? "Personal reactivado con éxito" : "Personal desactivado con éxito";
            return sendResponse(res, 200, message, { user });
        } catch (error) {
            return this.handleError(res, error, "Error cambiando estatus del usuario");
        }
    }

    async deleteUser(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de usuario inválido");
            }
            const actorUserId = (req as any).user?.id ? Number((req as any).user.id) : undefined;
            const user = await this.service.softDeleteUser(id, actorUserId);
            return sendResponse(res, 200, "Personal eliminado con éxito", { user });
        } catch (error) {
            return this.handleError(res, error, "Error eliminando usuario");
        }
    }

    async getAllPermissions(_req: Request, res: Response) {
        try {
            const permissions = await this.service.getAllPermissions();
            return sendResponse(res, 200, "Catálogo de permisos", { permissions });
        } catch (error) {
            return this.handleError(res, error, "Error obteniendo catálogo de permisos");
        }
    }

    async getUserPermissions(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de usuario inválido");
            }
            const permissions = await this.service.getUserPermissions(id);
            return sendResponse(res, 200, "Permisos del usuario", { permissions });
        } catch (error) {
            return this.handleError(res, error, "Error obteniendo permisos del usuario");
        }
    }

    async syncUserPermissions(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de usuario inválido");
            }
            const permissionIds = req.body?.permissions ?? req.body?.permissionIds ?? [];
            const permissions = await this.service.syncUserPermissions(id, permissionIds);
            return sendResponse(res, 200, "Permisos actualizados con éxito", { permissions });
        } catch (error) {
            return this.handleError(res, error, "Error actualizando permisos del usuario");
        }
    }

    async addUserPermissions(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de usuario inválido");
            }
            const permissionIds = req.body?.permissions ?? req.body?.permissionIds ?? [];
            const permissions = await this.service.addUserPermissions(id, permissionIds);
            return sendResponse(res, 200, "Permisos asignados con éxito", { permissions });
        } catch (error) {
            return this.handleError(res, error, "Error asignando permisos al usuario");
        }
    }

    async removeUserPermissions(req: Request, res: Response) {
        try {
            const id = this.parseId(req.params.id);
            if (!id) {
                return sendResponse(res, 400, "ID de usuario inválido");
            }
            const permissionIds = req.body?.permissions ?? req.body?.permissionIds ?? [];
            const permissions = await this.service.removeUserPermissions(id, permissionIds);
            return sendResponse(res, 200, "Permisos eliminados con éxito", { permissions });
        } catch (error) {
            return this.handleError(res, error, "Error eliminando permisos del usuario");
        }
    }
}
