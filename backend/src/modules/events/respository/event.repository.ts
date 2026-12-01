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

export interface EventQueryParams {
    pageNumber?: number;
    pageLength?: number;
    search?: string;
    filterSolver?: string | number;
    filterStatus?: string | number;
    filterInventory?: string;
    filterDate?: string;
    filterPayment?: string;
    filterPaymentType?: string;
    logisticsStatus?: string | number;
    orderBy?: string | number;
    byAuthorizing?: boolean;
}

export interface EventRepository {
    getListEvents(params: EventQueryParams): Promise<{ data: Event[], pagination: any, countEventsByAuthorizing?: number } | null>;
    getCalendarEvents(startDate: string, endDate: string, filterByDate?: string): Promise<Event[]>;
    addComment(eventoId: number, comment: string, userId: number, userName: string): Promise<any>;
    deleteComment(commentId: number): Promise<boolean>;
    getEvent(event_id: Number): Promise<Event | null>;
    getEventDetail(event_id: number): Promise<EventDetailResponse | null>;
    getCatalogs(): Promise<CatalogsResponse>;
    createQuickClient(dto: CreateQuickClientDTO): Promise<any>;
    createQuickCompany(dto: CreateQuickCompanyDTO): Promise<any>;
    createQuickPlace(dto: CreateQuickPlaceDTO): Promise<any>;
    saveOrUpdateQuote(dto: SaveQuoteDTO, userId?: number, userName?: string): Promise<{ id: number; message: string; url_seguimiento?: string }>;
    authorizeStockProduct(password: string): Promise<{ authorized: boolean; message: string }>;
    getSolvers(): Promise<{ id: number; name: string }[]>;
    createEvent(data: Array<Event>): Promise<Event | null>;
    updateEvent(data: Array<Event>): Promise<Event | null>;
    deleteEvent(event_id: Number): Promise<Event | null>;

    // Row actions & lifecycle transitions
    authorizeEvent(eventId: number, userName: string): Promise<Event | null>;
    confirmEvent(eventId: number, userName: string): Promise<{ ok: boolean; error?: string; message: string; event?: Event | null }>;
    cancelEvent(eventId: number, userName: string): Promise<Event | null>;
    uncancelEvent(eventId: number, userName: string): Promise<Event | null>;
    duplicateEvent(eventId: number, userName: string): Promise<Event | null>;
    completeEvent(eventId: number, userName: string): Promise<{ event: Event; details: any[] } | null>;
    changeDeliveryStatus(eventId: number, statusEntrega: number, userName: string): Promise<Event | null>;

    // Loss Note
    getLossNote(eventId: number): Promise<LossNoteResponse | null>;
    updateQuantityReceived(eventId: number, productoId: number, cantidadRecibida: number, detalleId?: number): Promise<{ affectedRows: number }>;

    // Payments
    getEventPayments(eventId: number): Promise<EventPaymentsResponse | null>;
    changePaymentStatus(eventId: number, dto: ChangePaymentStatusDTO, userId: number, userName: string): Promise<{ message: string; status_pago?: number; status_deposito?: number }>;
    updatePaymentConfig(eventId: number, dto: UpdatePaymentConfigDTO, userName: string): Promise<Event | null>;
    addPayment(dto: AddPaymentDTO, userId: number): Promise<any>;
    deleteIncome(ingresoId: number, userId: number): Promise<{ ok: boolean; message: string; ingreso?: any }>;
}