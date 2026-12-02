import { IncomeStatus } from "../../../constants/status_events";
import {
    CreateIncomeDTO,
    IncomeActionResult,
    IncomeDetailResponse,
    IncomeItem,
    IncomeListFilters,
    IncomeListResponse,
    UpdateIncomeDTO,
} from "../interfaces/income.interface";

export interface IncomeRepository {
    list(filters: IncomeListFilters): Promise<IncomeListResponse>;
    listForExport(filters: IncomeListFilters): Promise<IncomeItem[]>;
    getById(id: number): Promise<IncomeDetailResponse | null>;
    create(dto: CreateIncomeDTO, userId: number): Promise<IncomeActionResult>;
    update(id: number, dto: UpdateIncomeDTO, userId: number): Promise<IncomeActionResult>;
    authorize(id: number, userId: number): Promise<IncomeActionResult>;
    reject(id: number, userId: number, reason?: string): Promise<IncomeActionResult>;
    changeStatus(id: number, status: IncomeStatus, userId: number): Promise<IncomeActionResult>;
    delete(id: number, userId: number): Promise<IncomeActionResult>;
}
