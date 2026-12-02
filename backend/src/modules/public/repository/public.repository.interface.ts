import { PublicPolicyItem } from "../interfaces/public.interface";

export interface PublicRepositoryInterface {
    findEventIdByTrackingToken(token: string): Promise<number | null>;
    getEventHeaderById(eventId: number): Promise<any | null>;
    getEventProductsById(eventId: number): Promise<any[]>;
    getEventSectionsById(eventId: number): Promise<any[]>;
    getActivePolicies(): Promise<PublicPolicyItem[]>;
    updateQuoteSignature(
        eventId: number,
        filename: string,
        correctDatos: number,
        acceptPoliticas: number
    ): Promise<void>;
    updateLogisticsSignature(
        eventId: number,
        filename: string | null,
        statusFirmas: string,
        correctDatos: number,
        acceptPoliticas: number
    ): Promise<void>;
    insertEventLog(
        eventId: number,
        accion: string,
        creadoPor: string,
        descripcion: string
    ): Promise<void>;
    insertQuoteSignedNotification(
        eventId: number,
        agenteId: number | null
    ): Promise<void>;
}
