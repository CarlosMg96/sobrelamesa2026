import {
    ConfirmReceivedItemInput,
    ConfirmReceivedResult,
    InternalCommentItem,
    WarehouseColumn,
    WarehouseEventDetailResponse,
    WarehouseEventItem,
    WarehouseListFilters,
} from "../interfaces/warehouse.interface";

export interface WarehouseRepository {
    getWarehouseEvents(filters: WarehouseListFilters): Promise<WarehouseEventItem[]>;
    getEventDetailById(eventId: number): Promise<WarehouseEventDetailResponse | null>;
    updateWarehouseColumn(eventId: number, targetColumn: WarehouseColumn): Promise<WarehouseEventItem | null>;
    updateStatusEntrega(eventId: number, statusEntrega: number): Promise<WarehouseEventItem | null>;
    updateReceivedQuantity(
        eventId: number,
        productoId: number,
        cantidadRecibida: number,
        rowPosition?: number
    ): Promise<number>;
    confirmProductsReceived(
        eventId: number,
        items: ConfirmReceivedItemInput[],
        userId: number,
        userName: string
    ): Promise<ConfirmReceivedResult | null>;
    completeEvent(eventId: number, userName: string): Promise<WarehouseEventItem | null>;
    passToLossNote(eventId: number, userName: string): Promise<WarehouseEventItem | null>;
    saveRemissionSignature(
        eventId: number,
        fileName: string,
        userName: string
    ): Promise<WarehouseEventItem | null>;
    getInternalComments(eventId: number): Promise<InternalCommentItem[]>;
    createInternalComment(
        eventId: number,
        userId: number,
        userName: string,
        comentario: string
    ): Promise<InternalCommentItem>;
    updateInternalComment(
        commentId: number,
        userId: number,
        comentario: string
    ): Promise<{ updated: boolean; forbidden?: boolean; comment?: InternalCommentItem }>;
    deleteInternalComment(
        commentId: number,
        userId: number
    ): Promise<{ deleted: boolean; forbidden?: boolean }>;
    getUserNameById(userId: number): Promise<string>;
}
