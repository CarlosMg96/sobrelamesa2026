import {
    CreateEventTypeInput,
    CreateHolidayInput,
    CreatePolicyInput,
    EventTypeDTO,
    HolidayDTO,
    PolicyDTO,
    PolicyType,
    ReorderPolicyItem,
    SeedHolidaysResult,
    SettingsSummaryDTO,
    UpdateEventTypeInput,
    UpdateHolidayInput,
    UpdatePolicyInput,
} from "../interfaces/settings.interface";
import {
    mapEventTypeRowToDTO,
    mapHolidayRowToDTO,
    mapPolicyRowToDTO,
} from "../mappers/settings.mapper";
import { SettingsRepository } from "../repository/settings.repository";

export class SettingsServiceError extends Error {
    constructor(message: string, public readonly statusCode: number = 400) {
        super(message);
        this.name = "SettingsServiceError";
    }
}

const VALID_HOLIDAY_ORIGINS = new Set(["OFICIAL", "PERSONALIZADO"]);
const VALID_HOLIDAY_ACTIONS = new Set(["ALERTA", "BLOQUEO", "CARGO_EXTRA", "HORARIO_ESPECIAL"]);
const VALID_POLICY_TYPES = new Set<PolicyType>(["Titulo", "Descripcion", "Subtitulo"]);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class SettingsService {
    constructor(private readonly repository: SettingsRepository) {}

    // =========================================================================
    // SUMMARY
    // =========================================================================
    async getSummary(): Promise<SettingsSummaryDTO> {
        const currentYear = new Date().getFullYear();
        return this.repository.getSummary(currentYear);
    }

    // =========================================================================
    // HOLIDAYS
    // =========================================================================
    async listHolidays(yearParam?: string): Promise<HolidayDTO[]> {
        let parsedYear: number | "ALL" | undefined;

        if (yearParam && yearParam.toUpperCase() === "ALL") {
            parsedYear = "ALL";
        } else if (yearParam && yearParam.trim() !== "") {
            const num = Number(yearParam);
            if (!Number.isInteger(num) || num < 2000 || num > 2100) {
                throw new SettingsServiceError("El año especificado es inválido.", 400);
            }
            parsedYear = num;
        }

        const rows = await this.repository.findHolidays(parsedYear);
        return rows.map(mapHolidayRowToDTO);
    }

    async createHoliday(input: CreateHolidayInput): Promise<HolidayDTO> {
        const fecha = String(input.fecha || "").trim();
        if (!DATE_REGEX.test(fecha)) {
            throw new SettingsServiceError("La fecha es obligatoria y debe tener formato YYYY-MM-DD.", 400);
        }

        const nombre = String(input.nombre || "").trim() || "Día bloqueado / inhábil";
        if (nombre.length > 191) {
            throw new SettingsServiceError("El nombre no puede superar los 191 caracteres.", 400);
        }

        const tipo = input.tipo ? String(input.tipo).toUpperCase().trim() : "PERSONALIZADO";
        if (!VALID_HOLIDAY_ORIGINS.has(tipo)) {
            throw new SettingsServiceError("Tipo de feriado inválido (use OFICIAL o PERSONALIZADO).", 400);
        }

        const tipoAccion = input.tipo_accion ? String(input.tipo_accion).toUpperCase().trim() : "ALERTA";
        if (!VALID_HOLIDAY_ACTIONS.has(tipoAccion)) {
            throw new SettingsServiceError("Tipo de acción inválido.", 400);
        }

        const costoExtra = input.costo_extra !== undefined ? Number(input.costo_extra) : 0;
        if (Number.isNaN(costoExtra) || costoExtra < 0) {
            throw new SettingsServiceError("El costo extra debe ser un número mayor o igual a 0.", 400);
        }

        const porcentajeExtra = input.porcentaje_extra !== undefined ? Number(input.porcentaje_extra) : 0;
        if (Number.isNaN(porcentajeExtra) || porcentajeExtra < 0 || porcentajeExtra > 100) {
            throw new SettingsServiceError("El porcentaje extra debe estar entre 0 y 100.", 400);
        }

        const existing = await this.repository.findHolidayByDate(fecha);
        if (existing) {
            throw new SettingsServiceError(
                `Ya existe un día feriado registrado para la fecha ${fecha} (${existing.nombre}).`,
                409
            );
        }

        const row = await this.repository.createHoliday({
            fecha,
            nombre,
            tipo,
            bloqueado: input.bloqueado === undefined ? true : Boolean(input.bloqueado),
            tipo_accion: tipoAccion,
            costo_extra: costoExtra,
            porcentaje_extra: porcentajeExtra,
            forzar_tipo_horario: input.forzar_tipo_horario ? String(input.forzar_tipo_horario).trim() : null,
            notas: input.notas !== undefined && input.notas !== null ? String(input.notas).trim() || null : null,
            created_by: input.created_by ?? null,
        });

        return mapHolidayRowToDTO(row);
    }

    async updateHoliday(id: number, input: UpdateHolidayInput): Promise<HolidayDTO> {
        const existing = await this.repository.findHolidayById(id);
        if (!existing) {
            throw new SettingsServiceError("No se encontró el día feriado solicitado.", 404);
        }

        const updatePayload: UpdateHolidayInput = {};

        if (input.fecha !== undefined) {
            const fecha = String(input.fecha).trim();
            if (!DATE_REGEX.test(fecha)) {
                throw new SettingsServiceError("La fecha debe tener formato YYYY-MM-DD.", 400);
            }
            if (fecha !== String(existing.fecha)) {
                const collision = await this.repository.findHolidayByDate(fecha);
                if (collision && Number(collision.id) !== id) {
                    throw new SettingsServiceError(
                        `Ya existe otro registro para la fecha ${fecha} (${collision.nombre}).`,
                        409
                    );
                }
            }
            updatePayload.fecha = fecha;
        }

        if (input.nombre !== undefined) {
            const nombre = String(input.nombre).trim();
            if (!nombre) {
                throw new SettingsServiceError("El nombre de la festividad es obligatorio.", 400);
            }
            if (nombre.length > 191) {
                throw new SettingsServiceError("El nombre no puede superar los 191 caracteres.", 400);
            }
            updatePayload.nombre = nombre;
        }

        if (input.tipo !== undefined) {
            const tipo = String(input.tipo).toUpperCase().trim();
            if (!VALID_HOLIDAY_ORIGINS.has(tipo)) {
                throw new SettingsServiceError("Tipo de feriado inválido.", 400);
            }
            updatePayload.tipo = tipo;
        }

        if (input.bloqueado !== undefined) {
            updatePayload.bloqueado = Boolean(input.bloqueado);
        }

        if (input.tipo_accion !== undefined) {
            const tipoAccion = String(input.tipo_accion).toUpperCase().trim();
            if (!VALID_HOLIDAY_ACTIONS.has(tipoAccion)) {
                throw new SettingsServiceError("Tipo de acción inválido.", 400);
            }
            updatePayload.tipo_accion = tipoAccion;
        }

        if (input.costo_extra !== undefined) {
            const costoExtra = Number(input.costo_extra);
            if (Number.isNaN(costoExtra) || costoExtra < 0) {
                throw new SettingsServiceError("El costo extra debe ser un número mayor o igual a 0.", 400);
            }
            updatePayload.costo_extra = costoExtra;
        }

        if (input.porcentaje_extra !== undefined) {
            const porcentajeExtra = Number(input.porcentaje_extra);
            if (Number.isNaN(porcentajeExtra) || porcentajeExtra < 0 || porcentajeExtra > 100) {
                throw new SettingsServiceError("El porcentaje extra debe estar entre 0 y 100.", 400);
            }
            updatePayload.porcentaje_extra = porcentajeExtra;
        }

        if (input.forzar_tipo_horario !== undefined) {
            updatePayload.forzar_tipo_horario = input.forzar_tipo_horario
                ? String(input.forzar_tipo_horario).trim()
                : null;
        }

        if (input.notas !== undefined) {
            updatePayload.notas =
                input.notas !== null ? String(input.notas).trim() || null : null;
        }

        const updated = await this.repository.updateHoliday(id, updatePayload);
        if (!updated) {
            throw new SettingsServiceError("No se pudo actualizar el día feriado.", 500);
        }
        return mapHolidayRowToDTO(updated);
    }

    async toggleHolidayBlocked(id: number): Promise<HolidayDTO> {
        const updated = await this.repository.toggleHolidayBlocked(id);
        if (!updated) {
            throw new SettingsServiceError("No se encontró el día feriado seleccionado.", 404);
        }
        return mapHolidayRowToDTO(updated);
    }

    async deleteHoliday(id: number): Promise<void> {
        const deleted = await this.repository.deleteHoliday(id);
        if (!deleted) {
            throw new SettingsServiceError("No se encontró el día feriado a eliminar.", 404);
        }
    }

    async seedHolidaysForYear(yearInput?: unknown): Promise<SeedHolidaysResult> {
        const year = yearInput ? Number(yearInput) : new Date().getFullYear();
        if (!Number.isInteger(year) || year < 2000 || year > 2100) {
            throw new SettingsServiceError("El año para cargar feriados debe estar entre 2000 y 2100.", 400);
        }
        return this.repository.seedHolidaysForYear(year);
    }

    // =========================================================================
    // POLICIES
    // =========================================================================
    async listPolicies(includeInactive = false): Promise<PolicyDTO[]> {
        const rows = await this.repository.findPolicies(includeInactive);
        return rows.map(mapPolicyRowToDTO);
    }

    async createPolicy(input: CreatePolicyInput): Promise<PolicyDTO> {
        const politicas = String(input.politicas || "").trim();
        if (!politicas) {
            throw new SettingsServiceError("El contenido de la política es obligatorio.", 400);
        }

        const typePoliticas: PolicyType = input.type_politicas || "Descripcion";
        if (!VALID_POLICY_TYPES.has(typePoliticas)) {
            throw new SettingsServiceError("Tipo de política inválido (Titulo, Subtitulo o Descripcion).", 400);
        }

        const rowOrder =
            input.row_order !== undefined && input.row_order !== null
                ? Number(input.row_order)
                : undefined;

        const row = await this.repository.createPolicy({
            politicas,
            type_politicas: typePoliticas,
            row_order: rowOrder !== undefined && Number.isInteger(rowOrder) ? rowOrder : undefined,
            created_for: input.created_for ?? null,
        });
        return mapPolicyRowToDTO(row);
    }

    async updatePolicy(id: number, input: UpdatePolicyInput): Promise<PolicyDTO> {
        const existing = await this.repository.findPolicyById(id);
        if (!existing) {
            throw new SettingsServiceError("No se encontró la política solicitada.", 404);
        }

        const updatePayload: UpdatePolicyInput = {
            created_for: input.created_for ?? existing.created_for,
        };

        if (input.politicas !== undefined) {
            const content = String(input.politicas).trim();
            if (!content) {
                throw new SettingsServiceError("El contenido de la política no puede estar vacío.", 400);
            }
            updatePayload.politicas = content;
        }

        if (input.type_politicas !== undefined) {
            if (!VALID_POLICY_TYPES.has(input.type_politicas)) {
                throw new SettingsServiceError("Tipo de política inválido.", 400);
            }
            updatePayload.type_politicas = input.type_politicas;
        }

        if (input.row_order !== undefined) {
            const order = Number(input.row_order);
            if (!Number.isInteger(order) || order < 0) {
                throw new SettingsServiceError("El orden debe ser un entero mayor o igual a 0.", 400);
            }
            updatePayload.row_order = order;
        }

        if (input.status !== undefined) {
            const st = Number(input.status);
            if (st !== 0 && st !== 1) {
                throw new SettingsServiceError("El estatus debe ser 0 o 1.", 400);
            }
            updatePayload.status = st;
        }

        const updated = await this.repository.updatePolicy(id, updatePayload);
        if (!updated) {
            throw new SettingsServiceError("No se pudo actualizar la política.", 500);
        }
        return mapPolicyRowToDTO(updated);
    }

    async togglePolicyStatus(id: number): Promise<PolicyDTO> {
        const updated = await this.repository.togglePolicyStatus(id);
        if (!updated) {
            throw new SettingsServiceError("No se encontró la política solicitada.", 404);
        }
        return mapPolicyRowToDTO(updated);
    }

    async deletePolicy(id: number, permanent = false): Promise<void> {
        const ok = await this.repository.deletePolicy(id, permanent);
        if (!ok) {
            throw new SettingsServiceError("No se encontró la política a eliminar.", 404);
        }
    }

    async reorderPolicies(rawItems: unknown): Promise<PolicyDTO[]> {
        if (!Array.isArray(rawItems) || rawItems.length === 0) {
            throw new SettingsServiceError("Debe enviar una lista de políticas para reordenar.", 400);
        }

        const items: ReorderPolicyItem[] = rawItems.map((entry: any, index: number) => {
            const id = Number(entry?.id);
            const rawOrder = entry?.row_order ?? entry?.position ?? entry?.orden ?? index + 1;
            const row_order = Number(rawOrder);
            if (!Number.isInteger(id) || id <= 0) {
                throw new SettingsServiceError("Todos los elementos deben incluir un id válido.", 400);
            }
            if (!Number.isInteger(row_order) || row_order < 0) {
                throw new SettingsServiceError("El orden debe ser un entero mayor o igual a 0.", 400);
            }
            return { id, row_order };
        });

        await this.repository.reorderPolicies(items);
        return this.listPolicies(true);
    }

    // =========================================================================
    // EVENT TYPES (tipo_evento)
    // =========================================================================
    async listEventTypes(includeInactive = true): Promise<EventTypeDTO[]> {
        const rows = await this.repository.findEventTypes(includeInactive);
        return rows.map(mapEventTypeRowToDTO);
    }

    async createEventType(input: CreateEventTypeInput): Promise<EventTypeDTO> {
        const evento = String(input.evento || "").trim();
        if (!evento) {
            throw new SettingsServiceError("El nombre del tipo de evento es obligatorio.", 400);
        }
        if (evento.length > 255) {
            throw new SettingsServiceError("El nombre del tipo de evento es demasiado largo.", 400);
        }
        const row = await this.repository.createEventType({ evento });
        return mapEventTypeRowToDTO(row);
    }

    async updateEventType(id: number, input: UpdateEventTypeInput): Promise<EventTypeDTO> {
        const existing = await this.repository.findEventTypeById(id);
        if (!existing) {
            throw new SettingsServiceError("No se encontró el tipo de evento.", 404);
        }

        const updatePayload: UpdateEventTypeInput = {};
        if (input.evento !== undefined) {
            const evento = String(input.evento).trim();
            if (!evento) {
                throw new SettingsServiceError("El nombre del tipo de evento no puede estar vacío.", 400);
            }
            updatePayload.evento = evento;
        }
        if (input.status !== undefined) {
            const st = Number(input.status);
            if (st !== 0 && st !== 1) {
                throw new SettingsServiceError("El estatus debe ser 0 o 1.", 400);
            }
            updatePayload.status = st;
        }

        const updated = await this.repository.updateEventType(id, updatePayload);
        if (!updated) {
            throw new SettingsServiceError("No se pudo actualizar el tipo de evento.", 500);
        }
        return mapEventTypeRowToDTO(updated);
    }

    async toggleEventTypeStatus(id: number): Promise<EventTypeDTO> {
        const updated = await this.repository.toggleEventTypeStatus(id);
        if (!updated) {
            throw new SettingsServiceError("No se encontró el tipo de evento.", 404);
        }
        return mapEventTypeRowToDTO(updated);
    }

    async deleteEventType(id: number): Promise<void> {
        const ok = await this.repository.deleteEventType(id);
        if (!ok) {
            throw new SettingsServiceError("No se encontró el tipo de evento a eliminar.", 404);
        }
    }
}
