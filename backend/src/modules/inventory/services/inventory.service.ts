import {
    INVENTORY_DAY_DEFAULT_DAYS,
    INVENTORY_DAY_MAX_DAYS,
    INVENTORY_DAY_MIN_DAYS,
} from "../../../constants/inventory.constants";
import {
    InventoryAllItem,
    InventoryCategory,
    InventoryDayDetailResult,
    InventoryDayEventDetailResult,
    InventoryDayMatrixResult,
    InventoryRangeItem,
    LossNoteProductItem,
    MaintenanceCategoryInfo,
    ProductEventsResult,
} from "../interfaces/inventory.interface";
import { InventoryRepository } from "../repository/inventory.repository";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function todayIsoDate(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function currentMonthRange(): { startDate: string; endDate: string } {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const first = new Date(y, m, 1);
    const last = new Date(y, m + 1, 0);
    const fmt = (dt: Date) =>
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    return { startDate: fmt(first), endDate: fmt(last) };
}

export class InventoryService {
    constructor(private readonly repo: InventoryRepository) {}

    async getInventoryAll(search?: string): Promise<InventoryAllItem[]> {
        return this.repo.getInventoryAll(search);
    }

    async getInventoryByDateRange(startDate?: string, endDate?: string): Promise<{
        startDate: string;
        endDate: string;
        inventario: InventoryRangeItem[];
    }> {
        const defaults = currentMonthRange();
        const validStart = startDate && ISO_DATE_REGEX.test(startDate) ? startDate : defaults.startDate;
        const validEnd = endDate && ISO_DATE_REGEX.test(endDate) ? endDate : defaults.endDate;

        const inventario = await this.repo.getInventoryByDateRange(validStart, validEnd);
        return {
            startDate: validStart,
            endDate: validEnd,
            inventario,
        };
    }

    async getProductEvents(
        productoId: number,
        startDate?: string,
        endDate?: string
    ): Promise<ProductEventsResult> {
        const validStart = startDate && ISO_DATE_REGEX.test(startDate) ? startDate : undefined;
        const validEnd = endDate && ISO_DATE_REGEX.test(endDate) ? endDate : undefined;
        return this.repo.getProductEvents(productoId, validStart, validEnd);
    }

    async getLossNoteProducts(
        eventId: number,
        onlyLossNoteAdded: boolean
    ): Promise<LossNoteProductItem[]> {
        return this.repo.getLossNoteProducts(eventId, onlyLossNoteAdded);
    }

    async getDayCategories(): Promise<InventoryCategory[]> {
        return this.repo.getDayCategories();
    }

    async getDayMatrix(params: {
        startDate?: string;
        days?: number;
        categoria?: number | null;
        q?: string;
        maintenance?: boolean;
    }): Promise<InventoryDayMatrixResult> {
        const start =
            params.startDate && ISO_DATE_REGEX.test(params.startDate)
                ? params.startDate
                : todayIsoDate();

        let days = Number(params.days);
        if (!Number.isFinite(days) || days === 0) {
            days = INVENTORY_DAY_DEFAULT_DAYS;
        }
        if (days < INVENTORY_DAY_MIN_DAYS) {
            days = INVENTORY_DAY_MIN_DAYS;
        }
        if (days > INVENTORY_DAY_MAX_DAYS) {
            days = INVENTORY_DAY_MAX_DAYS;
        }

        const includeMaint = params.maintenance !== undefined ? params.maintenance : true;
        return this.repo.getDayMatrix(
            start,
            Math.floor(days),
            params.categoria || null,
            (params.q || "").trim(),
            includeMaint
        );
    }

    async getDayDetail(params: {
        date?: string;
        categoria?: number | null;
        q?: string;
        maintenance?: boolean;
    }): Promise<InventoryDayDetailResult> {
        const date =
            params.date && ISO_DATE_REGEX.test(params.date) ? params.date : todayIsoDate();
        const includeMaint = params.maintenance !== undefined ? params.maintenance : true;

        return this.repo.getDayDetail(
            date,
            params.categoria || null,
            (params.q || "").trim(),
            includeMaint
        );
    }

    async getDayEventDetail(eventId: number): Promise<InventoryDayEventDetailResult | null> {
        return this.repo.getDayEventDetail(eventId);
    }

    async getMaintenanceInfo(): Promise<MaintenanceCategoryInfo[]> {
        return this.repo.getMaintenanceInfo();
    }
}
