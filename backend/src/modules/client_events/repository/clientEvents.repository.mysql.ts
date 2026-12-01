import { RowDataPacket } from "mysql2";
import { db } from "../../../config/database";
import {
    ClientEntityInfo,
    ClientEventItem,
    ClientEventsFilter,
    ClientSearchResult,
} from "../interfaces/clientEvents.interface";
import { ClientEventsMapper } from "../mappers/clientEvents.mapper";
import { ClientEventsRepository } from "./clientEvents.repository";

export class ClientEventsRepositoryMySQL implements ClientEventsRepository {
    async searchEntities(term: string): Promise<ClientSearchResult> {
        const cleanTerm = term.trim();
        const like = `%${cleanTerm}%`;

        let empresasSql = `
            SELECT
                id,
                empresa,
                rfc_empresa,
                num_tel_empresa
            FROM empresas
            WHERE status_empresa = 1
        `;
        const empresasParams: any[] = [];

        if (cleanTerm !== "") {
            empresasSql += ` AND (empresa LIKE ? OR rfc_empresa LIKE ?)`;
            empresasParams.push(like, like);
        }

        empresasSql += ` ORDER BY empresa ASC LIMIT 15`;

        let clientesSql = `
            SELECT
                cliente.id,
                cliente.full_name,
                cliente.email,
                cliente.num_tel,
                cliente.empresa_id,
                empresas.empresa
            FROM persona_fisica AS cliente
            LEFT JOIN empresas ON empresas.id = cliente.empresa_id
            WHERE cliente.status = 1
        `;
        const clientesParams: any[] = [];

        if (cleanTerm !== "") {
            clientesSql += ` AND (cliente.full_name LIKE ? OR empresas.empresa LIKE ?)`;
            clientesParams.push(like, like);
        }

        clientesSql += ` ORDER BY cliente.full_name ASC LIMIT 20`;

        const [[empresasRows], [clientesRows]] = await Promise.all([
            db.query<RowDataPacket[]>(empresasSql, empresasParams),
            db.query<RowDataPacket[]>(clientesSql, clientesParams),
        ]);

        return {
            empresas: empresasRows.map((row) => ClientEventsMapper.toCompanySearchItem(row)),
            clientes: clientesRows.map((row) => ClientEventsMapper.toClientSearchItem(row)),
        };
    }

    async getClientInfo(clientId: number): Promise<ClientEntityInfo | null> {
        const sql = `
            SELECT
                cliente.id,
                cliente.full_name,
                cliente.email,
                cliente.num_tel,
                cliente.rfc,
                empresas.empresa
            FROM persona_fisica AS cliente
            LEFT JOIN empresas ON empresas.id = cliente.empresa_id
            WHERE cliente.id = ?
            LIMIT 1
        `;
        const [rows] = await db.query<RowDataPacket[]>(sql, [clientId]);
        if (!rows.length) return null;
        return ClientEventsMapper.toClientEntityInfo(rows[0]);
    }

    async getCompanyInfo(companyId: number): Promise<ClientEntityInfo | null> {
        const sql = `
            SELECT
                id,
                empresa,
                rfc_empresa,
                num_tel_empresa
            FROM empresas
            WHERE id = ?
            LIMIT 1
        `;
        const [rows] = await db.query<RowDataPacket[]>(sql, [companyId]);
        if (!rows.length) return null;
        return ClientEventsMapper.toCompanyEntityInfo(rows[0]);
    }

    async getEventsByEntity(
        entityType: "cliente" | "empresa",
        entityId: number,
        filter?: ClientEventsFilter
    ): Promise<ClientEventItem[]> {
        const whereClauses: string[] = [];
        const params: any[] = [];

        if (entityType === "empresa") {
            whereClauses.push("cliente.empresa_id = ?");
            params.push(entityId);
        } else {
            whereClauses.push("evento.cliente_id = ?");
            params.push(entityId);
        }

        if (filter?.status !== undefined && !Number.isNaN(filter.status)) {
            whereClauses.push("evento.estatus = ?");
            params.push(filter.status);
        }

        if (filter?.dateFrom) {
            whereClauses.push("LEFT(evento.fecha_evento, 10) >= ?");
            params.push(filter.dateFrom.substring(0, 10));
        }

        if (filter?.dateTo) {
            whereClauses.push("LEFT(evento.fecha_evento, 10) <= ?");
            params.push(filter.dateTo.substring(0, 10));
        }

        if (filter?.search && filter.search.trim() !== "") {
            const term = filter.search.trim();
            const cleanDigits = term.replace(/^#?0*/, "");
            const like = `%${term}%`;
            if (cleanDigits && /^\d+$/.test(cleanDigits)) {
                whereClauses.push(
                    "(evento.id = ? OR CONCAT('00', evento.id) LIKE ? OR cliente.full_name LIKE ? OR tipo_evento.evento LIKE ?)"
                );
                params.push(Number(cleanDigits), like, like, like);
            } else {
                whereClauses.push(
                    "(CONCAT('00', evento.id) LIKE ? OR cliente.full_name LIKE ? OR empresas.empresa LIKE ? OR tipo_evento.evento LIKE ?)"
                );
                params.push(like, like, like, like);
            }
        }

        const eventsSql = `
            SELECT
                evento.id,
                evento.fecha_evento,
                evento.fecha_cotizacion,
                evento.estatus,
                evento.status_recibido,
                evento.descuento,
                cliente.full_name,
                cliente.email,
                cliente.num_tel,
                empresas.empresa,
                users.name AS agente,
                tipo_evento.evento AS tipo_evento
            FROM evento
            INNER JOIN persona_fisica AS cliente ON cliente.id = evento.cliente_id
            LEFT JOIN empresas ON empresas.id = cliente.empresa_id
            LEFT JOIN users ON users.id = evento.agente_id
            LEFT JOIN tipo_evento ON tipo_evento.id = evento.tipo_evento
            WHERE ${whereClauses.join(" AND ")}
            ORDER BY evento.id DESC
        `;

        const [eventRows] = await db.query<RowDataPacket[]>(eventsSql, params);
        if (!eventRows.length) {
            return [];
        }

        const eventIds = eventRows.map((row) => Number(row.id));
        const lossEventIds = eventRows
            .filter((row) => Number(row.status_recibido) === 1)
            .map((row) => Number(row.id));

        // 1) Totales de cotización en batch (evita N+1; replica EventoController::total_quote)
        const quotePlaceholders = eventIds.map(() => "?").join(", ");
        const quotesSql = `
            SELECT
                de.evento_id,
                SUM(
                    de.cantidad * de.precio_producto * COALESCE(de.dias, 0) *
                    (1 - COALESCE(de.descuento, 0) / 100)
                ) AS total_con_iva
            FROM detalle_evento AS de
            INNER JOIN producto AS p ON p.id = de.producto_id
            INNER JOIN categoria_producto AS cp ON cp.id = p.categoria_producto_id
            WHERE de.agregado_en = 'c'
              AND de.evento_id IN (${quotePlaceholders})
            GROUP BY de.evento_id
        `;

        // 2) Pérdidas/faltantes en batch (evita N+1; replica calcularPerdidasEvento)
        const lossesPromise =
            lossEventIds.length > 0
                ? (() => {
                      const lossPlaceholders = lossEventIds.map(() => "?").join(", ");
                      const lossesSql = `
                          SELECT
                              de.evento_id,
                              SUM(
                                  (de.cantidad - de.cantidad_recibida) * de.precio_reposicion *
                                  (1 - CASE
                                      WHEN COALESCE(de.nota_descuento, 0) > 0
                                      THEN COALESCE(de.nota_descuento, 0) / 100
                                      ELSE 0
                                  END)
                              ) AS perdidas
                          FROM detalle_evento AS de
                          WHERE de.cantidad_recibida < de.cantidad
                            AND de.evento_id IN (${lossPlaceholders})
                          GROUP BY de.evento_id
                      `;
                      return db.query<RowDataPacket[]>(lossesSql, lossEventIds);
                  })()
                : Promise.resolve([[] as RowDataPacket[], []] as const);

        const [[quoteRows], [lossRows]] = await Promise.all([
            db.query<RowDataPacket[]>(quotesSql, eventIds),
            lossesPromise,
        ]);

        const quoteMap = new Map<number, number>();
        for (const row of quoteRows) {
            quoteMap.set(Number(row.evento_id), Number(row.total_con_iva || 0));
        }

        const lossMap = new Map<number, number>();
        for (const row of lossRows) {
            lossMap.set(Number(row.evento_id), Number(row.perdidas || 0));
        }

        const items = eventRows.map((row) => {
            const eventId = Number(row.id);
            return ClientEventsMapper.toEventItem(
                row,
                quoteMap.get(eventId) ?? 0,
                lossMap.get(eventId) ?? 0
            );
        });

        // Ordenamiento opcional
        if (filter?.sortBy) {
            const dir = filter.sortDir === "asc" ? 1 : -1;
            items.sort((a, b) => {
                switch (filter.sortBy) {
                    case "fecha_evento":
                        return a.fecha_evento.localeCompare(b.fecha_evento) * dir;
                    case "total_cotizacion":
                        return (a.total_cotizacion - b.total_cotizacion) * dir;
                    case "perdidas":
                        return (a.perdidas - b.perdidas) * dir;
                    case "id":
                    default:
                        return (a.id - b.id) * dir;
                }
            });
        }

        return items;
    }
}
