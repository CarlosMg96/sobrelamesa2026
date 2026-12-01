export enum StockMovementType {
    Purchase = 1,
    InternalLoss = 2,
    EventLoss = 3,
    Adjustment = 5,
}

export const ALLOWED_MANUAL_STOCK_MOVEMENTS: ReadonlyArray<number> = [
    StockMovementType.Purchase,
    StockMovementType.InternalLoss,
    StockMovementType.Adjustment,
];

export const STOCK_MOVEMENT_LABELS: Readonly<Record<number, string>> = {
    [StockMovementType.Purchase]: 'Compra',
    [StockMovementType.InternalLoss]: 'Pérdida Interna',
    [StockMovementType.EventLoss]: 'Pérdida Evento',
    [StockMovementType.Adjustment]: 'Actualización de Stock',
};

export enum CompanyRelationType {
    Provider = 1,
    Alliance = 2,
    Client = 3,
    AllianceProvider = 12,
    ProviderClient = 13,
    AllianceClient = 23,
    All = 123,
}

export const PROVIDER_COMPANY_TYPES: ReadonlyArray<number> = [
    CompanyRelationType.Provider,
    CompanyRelationType.AllianceProvider,
    CompanyRelationType.ProviderClient,
    CompanyRelationType.All,
];

export enum ProductLogAction {
    Create = 'Creación',
    Edit = 'Edición',
    Delete = 'Eliminación',
    Duplicate = 'Duplicación',
    Purchase = 'Compra',
    InternalLoss = 'Pérdida Interna',
    StockUpdate = 'Actualización de Stock',
}

export const DEFAULT_PRODUCT_IMAGE = 'default.png';
