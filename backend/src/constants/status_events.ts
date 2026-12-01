export enum StatusEvent {
    Cancelado = 0,
    Cotizado = 1,
    Pagado = 2,
    Confirmado = 3,
    PagadoEnAbonos = 4,
    Firmado = 5,
    Finalizado = 6
}

export const ACTIVE_RESERVED_EVENT_STATUSES: readonly StatusEvent[] = [
    StatusEvent.Pagado,
    StatusEvent.Confirmado
];

export const CONFIRMED_EVENT_STATUSES: readonly StatusEvent[] = [
    StatusEvent.Pagado,
    StatusEvent.Confirmado,
    StatusEvent.Finalizado
];

export enum StatusPago {
    Pendiente = 0,
    Pagado = 1,
    Muestra = 2,
    Anticipo = 3
}

export enum StatusDeposito {
    Pendiente = 0,
    Pagado = 1,
    Anticipo = 2,
    Devuelto = 3,
    DevueltoConPerdidas = 4,
    PerdidasPendientes = 5
}

export enum StatusEntrega {
    Pendiente = 1,
    EnTransito = 2,
    EntregadoDomicilio = 3,
    Recolectado = 4,
    EnRuta = 20,
    EnPreparacion = 20,
    Entregado = 21,
    ListoParaEntrega = 21
}

export enum IncomeStatus {
    NoAutorizado = 0,
    StandBy = 1,
    Autorizado = 2,
    Ingresado = 3
}

export enum IncomeType {
    Abono = 'Abono',
    Deposito = 'Deposito',
    Devolucion = 'Devolucion',
    Deuda = 'Deuda'
}

export enum PaymentActionOption {
    LiquidarEvento = 'liquidar-evento',
    LiquidarDeposito = 'liquidar-deposito',
    LiquidarEventoYDeposito = 'liquidar-evento-y-deposito',
    LiquidarNotaPerdida = 'liquidar-nota-perdida',
    SaveEventPayment = 'save_event_payment',
    SaveDepositPayment = 'save_deposit_payment',
    SaveDevolucionPayment = 'save_devolucion_payment',
    SaveBothPayments = 'save_both_payments',
    SaveLossPayment = 'save_loss_payment',
    Muestra = 'muestra'
}

export enum StatusRecibido {
    Pendiente = 0,
    NotaPerdida = 1,
    Finalizado = 2
}

export enum LogisticsFilterStatus {
    NotaPerdida = 1,
    Finalizado = 2,
    Pendiente = 3,
    NoConfirmado = 4,
    EnRuta = 20,
    Entregado = 21
}

export enum InventoryFilter {
    Available = 'Available',
    SoldOut = 'SoldOut'
}

export enum PaymentFilter {
    Paid = 'paid',
    Pending = 'pending'
}

export enum CalendarDateFilter {
    EventDate = 'event_date',
    StartDate = 'start_date',
    FechaEntrega = 'fecha_entrega',
    EndDate = 'end_date',
    FechaRecoleccion = 'fecha_recoleccion'
}

export enum EventOrderBy {
    FechaEventoAsc = 0,
    IdDesc = 1
}

export const FILTER_ALL_VALUE = '-1';
