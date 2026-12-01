import { Role } from "./roles";
import { ACTIVE_RESERVED_EVENT_STATUSES, StatusEvent } from "./status_events";

export const INVENTORY_RANGE_EVENT_STATUSES: readonly StatusEvent[] = [
    StatusEvent.Confirmado,
    StatusEvent.Finalizado,
];

export const INVENTORY_MOVEMENT_MIN_STATUS = StatusEvent.Confirmado;

export const INVENTORY_EVENT_SEARCH_MIN_STATUS = StatusEvent.Cotizado;

export const INVENTORY_DAY_RESERVED_STATUSES: readonly StatusEvent[] =
    ACTIVE_RESERVED_EVENT_STATUSES;

export const INVENTORY_DAY_DEFAULT_DAYS = 7;
export const INVENTORY_DAY_MIN_DAYS = 1;
export const INVENTORY_DAY_MAX_DAYS = 31;

export const LOSS_NOTE_ADDED_IN = "n";

export const INVENTORY_ALLOWED_ROLES: readonly Role[] = [
    Role.MASTER,
    Role.ADMIN,
    Role.SALES,
    Role.WAREHOUSE,
    Role.STAFF,
];
