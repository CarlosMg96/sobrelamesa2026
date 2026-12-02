import {
    LoginAttemptsFilters,
    LoginAttemptsResult,
    LoginAttemptStatusFilter,
    PaymentMethodsResult,
    ProductsLossesFilters,
    ProductsLossesResult,
    ReportDateRange,
    ReportSummaryResult,
    SalesBySolverFilters,
    SalesBySolverResult,
    SolverDateBy,
    SolverStatusFilter,
    TopClientsFilters,
    TopClientsResult,
    TopClientsSortBy,
    TopProductsFilters,
    TopProductsMode,
    TopProductsResult,
} from "../interfaces/reports.interface";
import { IReportsRepository } from "../repository/reports.repository.interface";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const formatYmd = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

export const getDefaultCurrentMonthRange = (): ReportDateRange => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return {
        startDate: formatYmd(first),
        endDate: formatYmd(last),
    };
};

export const normalizeDateRange = (
    startDate?: string,
    endDate?: string
): ReportDateRange => {
    const fallback = getDefaultCurrentMonthRange();
    const cleanStart =
        startDate && ISO_DATE_RE.test(startDate.trim())
            ? startDate.trim()
            : fallback.startDate;
    const cleanEnd =
        endDate && ISO_DATE_RE.test(endDate.trim())
            ? endDate.trim()
            : fallback.endDate;

    if (cleanStart > cleanEnd) {
        return { startDate: cleanEnd, endDate: cleanStart };
    }
    return { startDate: cleanStart, endDate: cleanEnd };
};

export class ReportsService {
    constructor(private readonly repository: IReportsRepository) {}

    async getSummary(startDate?: string, endDate?: string): Promise<ReportSummaryResult> {
        const range = normalizeDateRange(startDate, endDate);
        return this.repository.getSummary(range);
    }

    async getSalesBySolver(params: {
        startDate?: string;
        endDate?: string;
        dateBy?: string;
        agenteId?: number;
        status?: string;
    }): Promise<SalesBySolverResult> {
        const range = normalizeDateRange(params.startDate, params.endDate);
        const dateBy: SolverDateBy = params.dateBy === "quote" ? "quote" : "event";
        const allowedStatuses: SolverStatusFilter[] = [
            "all",
            "cancelados",
            "cotizados",
            "confirmados",
            "finalizados",
            "pagados",
        ];
        const status: SolverStatusFilter | undefined =
            params.status && allowedStatuses.includes(params.status as SolverStatusFilter)
                ? (params.status as SolverStatusFilter)
                : undefined;

        const filters: SalesBySolverFilters = {
            ...range,
            dateBy,
            agenteId:
                params.agenteId && Number.isFinite(params.agenteId) && params.agenteId > 0
                    ? params.agenteId
                    : undefined,
            status,
        };

        return this.repository.getSalesBySolver(filters);
    }

    async getTopProducts(params: {
        startDate?: string;
        endDate?: string;
        mode?: string;
        limit?: number;
        categoriaId?: number;
        search?: string;
    }): Promise<TopProductsResult> {
        const range = normalizeDateRange(params.startDate, params.endDate);
        const allowedModes: TopProductsMode[] = [
            "rentados",
            "liquidados",
            "cotizados",
            "todos",
        ];
        const mode: TopProductsMode =
            params.mode && allowedModes.includes(params.mode as TopProductsMode)
                ? (params.mode as TopProductsMode)
                : "rentados";

        const filters: TopProductsFilters = {
            ...range,
            mode,
            limit: params.limit,
            categoriaId:
                params.categoriaId && params.categoriaId > 0
                    ? params.categoriaId
                    : undefined,
            search: params.search,
        };

        return this.repository.getTopProducts(filters);
    }

    async getTopClients(params: {
        startDate?: string;
        endDate?: string;
        agenteId?: number;
        sortBy?: string;
        limit?: number;
    }): Promise<TopClientsResult> {
        const range = normalizeDateRange(params.startDate, params.endDate);
        const sortBy: TopClientsSortBy = params.sortBy === "eventos" ? "eventos" : "monto";

        const filters: TopClientsFilters = {
            ...range,
            agenteId:
                params.agenteId && params.agenteId > 0 ? params.agenteId : undefined,
            sortBy,
            limit: params.limit,
        };

        return this.repository.getTopClients(filters);
    }

    async getProductsLosses(params: {
        startDate?: string;
        endDate?: string;
        limit?: number;
    }): Promise<ProductsLossesResult> {
        const range = normalizeDateRange(params.startDate, params.endDate);
        const filters: ProductsLossesFilters = {
            ...range,
            limit: params.limit,
        };
        return this.repository.getProductsLosses(filters);
    }

    async getPaymentMethods(
        startDate?: string,
        endDate?: string
    ): Promise<PaymentMethodsResult> {
        const range = normalizeDateRange(startDate, endDate);
        return this.repository.getPaymentMethods(range);
    }

    async getLoginAttempts(params: {
        startDate?: string;
        endDate?: string;
        status?: string;
        search?: string;
        limit?: number;
    }): Promise<LoginAttemptsResult> {
        const range = normalizeDateRange(params.startDate, params.endDate);
        const status: LoginAttemptStatusFilter =
            params.status === "success" || params.status === "failed"
                ? params.status
                : "all";

        const filters: LoginAttemptsFilters = {
            ...range,
            status,
            search: params.search,
            limit: params.limit,
        };

        return this.repository.getLoginAttempts(filters);
    }
}
