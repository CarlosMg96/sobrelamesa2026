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

export interface InventoryRepository {
    getInventoryAll(search?: string): Promise<InventoryAllItem[]>;
    getInventoryByDateRange(startDate: string, endDate: string): Promise<InventoryRangeItem[]>;
    getProductEvents(productoId: number, startDate?: string, endDate?: string): Promise<ProductEventsResult>;
    getLossNoteProducts(eventId: number, onlyLossNoteAdded: boolean): Promise<LossNoteProductItem[]>;

    getDayCategories(): Promise<InventoryCategory[]>;
    getDayMatrix(
        startDate: string,
        days: number,
        categoria?: number | null,
        q?: string,
        includeMaint?: boolean
    ): Promise<InventoryDayMatrixResult>;
    getDayDetail(
        date: string,
        categoria?: number | null,
        q?: string,
        includeMaint?: boolean
    ): Promise<InventoryDayDetailResult>;
    getDayEventDetail(eventId: number): Promise<InventoryDayEventDetailResult | null>;
    getMaintenanceInfo(): Promise<MaintenanceCategoryInfo[]>;
}
