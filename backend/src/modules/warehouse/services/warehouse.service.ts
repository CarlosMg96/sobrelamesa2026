import fs from "fs";
import path from "path";
import {
    ConfirmReceivedItemInput,
    ConfirmReceivedResult,
    InternalCommentItem,
    WarehouseColumn,
    WarehouseEventDetailResponse,
    WarehouseEventItem,
    WarehouseListFilters,
} from "../interfaces/warehouse.interface";
import { isValidWarehouseColumn } from "../mappers/warehouse.mapper";
import { WarehouseRepository } from "../repository/warehouse.repository";

const SIGNATURES_DIR = path.resolve(process.cwd(), "uploads", "firmas_remision");

export class WarehouseService {
    constructor(private readonly repository: WarehouseRepository) {}

    async getWarehouseEvents(filters: WarehouseListFilters): Promise<WarehouseEventItem[]> {
        return this.repository.getWarehouseEvents(filters);
    }

    async getEventDetailById(eventId: number): Promise<WarehouseEventDetailResponse | null> {
        return this.repository.getEventDetailById(eventId);
    }

    async updateWarehouseColumn(
        eventId: number,
        targetColumn: string
    ): Promise<WarehouseEventItem | null> {
        if (!isValidWarehouseColumn(targetColumn)) {
            throw new Error("Columna destino no válida");
        }
        return this.repository.updateWarehouseColumn(eventId, targetColumn as WarehouseColumn);
    }

    async updateStatusEntrega(
        eventId: number,
        statusEntrega: number
    ): Promise<WarehouseEventItem | null> {
        return this.repository.updateStatusEntrega(eventId, statusEntrega);
    }

    async updateReceivedQuantity(
        eventId: number,
        productoId: number,
        cantidadRecibida: number,
        rowPosition?: number
    ): Promise<number> {
        return this.repository.updateReceivedQuantity(
            eventId,
            productoId,
            cantidadRecibida,
            rowPosition
        );
    }

    async confirmProductsReceived(
        eventId: number,
        items: ConfirmReceivedItemInput[],
        userId: number
    ): Promise<ConfirmReceivedResult | null> {
        const userName = await this.repository.getUserNameById(userId);
        return this.repository.confirmProductsReceived(eventId, items, userId, userName);
    }

    async completeEvent(eventId: number, userId: number): Promise<WarehouseEventItem | null> {
        const userName = await this.repository.getUserNameById(userId);
        return this.repository.completeEvent(eventId, userName);
    }

    async passToLossNote(eventId: number, userId: number): Promise<WarehouseEventItem | null> {
        const userName = await this.repository.getUserNameById(userId);
        return this.repository.passToLossNote(eventId, userName);
    }

    async saveRemissionSignature(
        eventId: number,
        base64Signature: string,
        userId: number
    ): Promise<{ event: WarehouseEventItem; fileName: string } | null> {
        const cleaned = String(base64Signature || "")
            .replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "")
            .trim();

        if (!cleaned) {
            throw new Error("Firma inválida o vacía");
        }

        const imgBuffer = Buffer.from(cleaned, "base64");
        if (!imgBuffer.length || imgBuffer.length < 32) {
            throw new Error("Firma inválida o malformada");
        }

        fs.mkdirSync(SIGNATURES_DIR, { recursive: true });
        const fileName = `${eventId}-${Date.now()}.png`;
        const filePath = path.join(SIGNATURES_DIR, fileName);
        fs.writeFileSync(filePath, imgBuffer);

        const userName = await this.repository.getUserNameById(userId);
        const event = await this.repository.saveRemissionSignature(eventId, fileName, userName);
        if (!event) {
            // Cleanup file if event not found
            try {
                fs.unlinkSync(filePath);
            } catch {
                // ignore
            }
            return null;
        }

        return { event, fileName };
    }

    resolveSignatureFilePath(filename: string): string | null {
        const safeName = path.basename(String(filename || ""));
        if (!safeName || safeName !== filename || !/^[a-zA-Z0-9._-]+\.png$/i.test(safeName)) {
            return null;
        }
        const fullPath = path.join(SIGNATURES_DIR, safeName);
        if (!fs.existsSync(fullPath)) {
            return null;
        }
        return fullPath;
    }

    async getInternalComments(eventId: number): Promise<InternalCommentItem[]> {
        return this.repository.getInternalComments(eventId);
    }

    async createInternalComment(
        eventId: number,
        userId: number,
        comentario: string
    ): Promise<InternalCommentItem> {
        const userName = await this.repository.getUserNameById(userId);
        return this.repository.createInternalComment(eventId, userId, userName, comentario);
    }

    async updateInternalComment(
        commentId: number,
        userId: number,
        comentario: string
    ): Promise<{ updated: boolean; forbidden?: boolean; comment?: InternalCommentItem }> {
        return this.repository.updateInternalComment(commentId, userId, comentario);
    }

    async deleteInternalComment(
        commentId: number,
        userId: number
    ): Promise<{ deleted: boolean; forbidden?: boolean }> {
        return this.repository.deleteInternalComment(commentId, userId);
    }
}
