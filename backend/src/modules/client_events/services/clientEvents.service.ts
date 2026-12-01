import {
    ClientEventsFilter,
    ClientEventsResult,
    ClientSearchResult,
} from "../interfaces/clientEvents.interface";
import { ClientEventsMapper } from "../mappers/clientEvents.mapper";
import { ClientEventsRepository } from "../repository/clientEvents.repository";

export class ClientEventsService {
    constructor(private readonly repository: ClientEventsRepository) {}

    async search(term: string): Promise<ClientSearchResult> {
        return this.repository.searchEntities(term);
    }

    async getClientEvents(
        clientId: number,
        filter?: ClientEventsFilter
    ): Promise<ClientEventsResult> {
        const [entity, eventos] = await Promise.all([
            this.repository.getClientInfo(clientId),
            this.repository.getEventsByEntity("cliente", clientId, filter),
        ]);

        return {
            entity,
            summary: ClientEventsMapper.buildSummary(eventos),
            eventos,
        };
    }

    async getCompanyEvents(
        companyId: number,
        filter?: ClientEventsFilter
    ): Promise<ClientEventsResult> {
        const [entity, eventos] = await Promise.all([
            this.repository.getCompanyInfo(companyId),
            this.repository.getEventsByEntity("empresa", companyId, filter),
        ]);

        return {
            entity,
            summary: ClientEventsMapper.buildSummary(eventos),
            eventos,
        };
    }
}
