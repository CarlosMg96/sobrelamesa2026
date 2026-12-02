import {
    ClientEntityInfo,
    ClientEventItem,
    ClientEventsFilter,
    ClientSearchResult,
} from "../interfaces/clientEvents.interface";

export interface ClientEventsRepository {
    searchEntities(term: string): Promise<ClientSearchResult>;
    getClientInfo(clientId: number): Promise<ClientEntityInfo | null>;
    getCompanyInfo(companyId: number): Promise<ClientEntityInfo | null>;
    getEventsByEntity(
        entityType: "cliente" | "empresa",
        entityId: number,
        filter?: ClientEventsFilter
    ): Promise<ClientEventItem[]>;
}
