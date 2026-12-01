import {
    CreateEventTypeInput,
    CreateHolidayInput,
    CreatePolicyInput,
    EventTypeRow,
    HolidayRow,
    PolicyRow,
    ReorderPolicyItem,
    SeedHolidaysResult,
    SettingsSummaryDTO,
    UpdateEventTypeInput,
    UpdateHolidayInput,
    UpdatePolicyInput,
} from "../interfaces/settings.interface";

export interface SettingsRepository {
    // Summary
    getSummary(currentYear: number): Promise<SettingsSummaryDTO>;

    // Holidays (dias_feriados)
    findHolidays(year?: number | "ALL"): Promise<HolidayRow[]>;
    findHolidayById(id: number): Promise<HolidayRow | null>;
    findHolidayByDate(fecha: string): Promise<HolidayRow | null>;
    createHoliday(data: CreateHolidayInput): Promise<HolidayRow>;
    updateHoliday(id: number, data: UpdateHolidayInput): Promise<HolidayRow | null>;
    toggleHolidayBlocked(id: number): Promise<HolidayRow | null>;
    deleteHoliday(id: number): Promise<boolean>;
    seedHolidaysForYear(year: number): Promise<SeedHolidaysResult>;

    // Policies (politicas)
    findPolicies(includeInactive?: boolean): Promise<PolicyRow[]>;
    findPolicyById(id: number): Promise<PolicyRow | null>;
    createPolicy(data: CreatePolicyInput): Promise<PolicyRow>;
    updatePolicy(id: number, data: UpdatePolicyInput): Promise<PolicyRow | null>;
    togglePolicyStatus(id: number): Promise<PolicyRow | null>;
    deletePolicy(id: number, permanent?: boolean): Promise<boolean>;
    reorderPolicies(items: ReorderPolicyItem[]): Promise<void>;

    // Event Types (tipo_evento)
    findEventTypes(includeInactive?: boolean): Promise<EventTypeRow[]>;
    findEventTypeById(id: number): Promise<EventTypeRow | null>;
    createEventType(data: CreateEventTypeInput): Promise<EventTypeRow>;
    updateEventType(id: number, data: UpdateEventTypeInput): Promise<EventTypeRow | null>;
    toggleEventTypeStatus(id: number): Promise<EventTypeRow | null>;
    deleteEventType(id: number): Promise<boolean>;
}
