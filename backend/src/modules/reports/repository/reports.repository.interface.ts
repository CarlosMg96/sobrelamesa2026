import {
    LoginAttemptsFilters,
    LoginAttemptsResult,
    PaymentMethodsResult,
    ProductsLossesFilters,
    ProductsLossesResult,
    ReportDateRange,
    ReportSummaryResult,
    SalesBySolverFilters,
    SalesBySolverResult,
    TopClientsFilters,
    TopClientsResult,
    TopProductsFilters,
    TopProductsResult,
} from "../interfaces/reports.interface";

export interface IReportsRepository {
    getSummary(range: ReportDateRange): Promise<ReportSummaryResult>;
    getSalesBySolver(filters: SalesBySolverFilters): Promise<SalesBySolverResult>;
    getTopProducts(filters: TopProductsFilters): Promise<TopProductsResult>;
    getTopClients(filters: TopClientsFilters): Promise<TopClientsResult>;
    getProductsLosses(filters: ProductsLossesFilters): Promise<ProductsLossesResult>;
    getPaymentMethods(range: ReportDateRange): Promise<PaymentMethodsResult>;
    getLoginAttempts(filters: LoginAttemptsFilters): Promise<LoginAttemptsResult>;
}
