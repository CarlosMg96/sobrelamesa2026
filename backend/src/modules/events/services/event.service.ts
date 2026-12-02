import { EventRepository, EventQueryParams } from "../respository/event.repository";
import {
    Event,
    EventDetailResponse,
    CatalogsResponse,
    SaveQuoteDTO,
    CreateQuickClientDTO,
    CreateQuickCompanyDTO,
    CreateQuickPlaceDTO,
    LossNoteResponse,
    EventPaymentsResponse,
    ChangePaymentStatusDTO,
    AddPaymentDTO,
    UpdatePaymentConfigDTO
} from "../interfaces/event";

export class EventService {
    constructor(private readonly repo: EventRepository) { }

    async getListEvents(params: EventQueryParams): Promise<{ data: Event[], pagination: any, countEventsByAuthorizing?: number } | null> {
        const result = await this.repo.getListEvents(params);

        if (result === null) {
            return null;
        }

        return result;
    }

    async getSolvers(): Promise<{ id: number; name: string }[]> {
        return await this.repo.getSolvers();
    }

    async createEvent(data: Array<Event>): Promise<Event | null> {
        const result = await this.repo.createEvent(data);
        if (result === null) {
            return null;
        }
        return result;
    }

    async updateEvent(data: Array<Event>): Promise<Event | null> {
        const result = await this.repo.updateEvent(data);
        if (result === null) {
            return null;
        }
        return result;
    }

    async deleteEvent(id: number): Promise<Event | null> {
        const result = await this.repo.deleteEvent(id);
        if (result === null) {
            return null;
        }
        return result;
    }

    async getEventById(id: number): Promise<Event | null> {
        const result = await this.repo.getEvent(id);
        if (result === null) {
            return null;
        }
        return result;
    }

    async getEventDetail(id: number): Promise<EventDetailResponse | null> {
        return await this.repo.getEventDetail(id);
    }

    async getCatalogs(): Promise<CatalogsResponse> {
        return await this.repo.getCatalogs();
    }

    async createQuickClient(dto: CreateQuickClientDTO): Promise<any> {
        return await this.repo.createQuickClient(dto);
    }

    async createQuickCompany(dto: CreateQuickCompanyDTO): Promise<any> {
        return await this.repo.createQuickCompany(dto);
    }

    async createQuickPlace(dto: CreateQuickPlaceDTO): Promise<any> {
        return await this.repo.createQuickPlace(dto);
    }

    async saveOrUpdateQuote(dto: SaveQuoteDTO, userId?: number, userName?: string): Promise<{ id: number; message: string; url_seguimiento?: string }> {
        return await this.repo.saveOrUpdateQuote(dto, userId, userName);
    }

    async getCalendarEvents(startDate: string, endDate: string, filterByDate?: string): Promise<Event[]> {
        return await this.repo.getCalendarEvents(startDate, endDate, filterByDate);
    }

    async addComment(eventoId: number, comment: string, userId: number, userName: string): Promise<any> {
        return await this.repo.addComment(eventoId, comment, userId, userName);
    }

    async authorizeStockProduct(password: string): Promise<{ authorized: boolean; message: string }> {
        return await this.repo.authorizeStockProduct(password);
    }

    async deleteComment(commentId: number): Promise<boolean> {
        return await this.repo.deleteComment(commentId);
    }

    async authorizeEvent(eventId: number, userName: string): Promise<Event | null> {
        return await this.repo.authorizeEvent(eventId, userName);
    }

    async confirmEvent(eventId: number, userName: string): Promise<{ ok: boolean; error?: string; message: string; event?: Event | null }> {
        return await this.repo.confirmEvent(eventId, userName);
    }

    async cancelEvent(eventId: number, userName: string): Promise<Event | null> {
        return await this.repo.cancelEvent(eventId, userName);
    }

    async uncancelEvent(eventId: number, userName: string): Promise<Event | null> {
        return await this.repo.uncancelEvent(eventId, userName);
    }

    async duplicateEvent(eventId: number, userName: string): Promise<Event | null> {
        return await this.repo.duplicateEvent(eventId, userName);
    }

    async completeEvent(eventId: number, userName: string): Promise<{ event: Event; details: any[] } | null> {
        return await this.repo.completeEvent(eventId, userName);
    }

    async changeDeliveryStatus(eventId: number, statusEntrega: number, userName: string): Promise<Event | null> {
        return await this.repo.changeDeliveryStatus(eventId, statusEntrega, userName);
    }

    async getLossNote(eventId: number): Promise<LossNoteResponse | null> {
        return await this.repo.getLossNote(eventId);
    }

    async updateQuantityReceived(eventId: number, productoId: number, cantidadRecibida: number, detalleId?: number): Promise<{ affectedRows: number }> {
        return await this.repo.updateQuantityReceived(eventId, productoId, cantidadRecibida, detalleId);
    }

    async getEventPayments(eventId: number): Promise<EventPaymentsResponse | null> {
        return await this.repo.getEventPayments(eventId);
    }

    async changePaymentStatus(eventId: number, dto: ChangePaymentStatusDTO, userId: number, userName: string): Promise<{ message: string; status_pago?: number; status_deposito?: number }> {
        return await this.repo.changePaymentStatus(eventId, dto, userId, userName);
    }

    async updatePaymentConfig(eventId: number, dto: UpdatePaymentConfigDTO, userName: string): Promise<Event | null> {
        return await this.repo.updatePaymentConfig(eventId, dto, userName);
    }

    async addPayment(dto: AddPaymentDTO, userId: number): Promise<any> {
        return await this.repo.addPayment(dto, userId);
    }

    async deleteIncome(ingresoId: number, userId: number): Promise<{ ok: boolean; message: string; ingreso?: any }> {
        return await this.repo.deleteIncome(ingresoId, userId);
    }
}
