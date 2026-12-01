import { RowDataPacket } from "mysql2";
import { db } from "../../../config/database";
import {
    LoginAttemptsFilters,
    LoginAttemptsResult,
    PaymentEventTypeRow,
    PaymentIncomeTypeRow,
    PaymentMethodIncomeRow,
    PaymentMethodsResult,
    ProductCategoryOption,
    ProductsLossesFilters,
    ProductsLossesResult,
    ReportDateRange,
    ReportSummaryResult,
    SalesBySolverFilters,
    SalesBySolverResult,
    SolverDateBy,
    SolverEventDetailRow,
    TopClientsFilters,
    TopClientsResult,
    TopProductsFilters,
    TopProductsMode,
    TopProductsResult,
} from "../interfaces/reports.interface";
import {
    getEventTipoPagoLabel,
    getIncomeFormaPagoLabel,
    ReportsMapper,
} from "../mappers/reports.mapper";
import { IReportsRepository } from "./reports.repository.interface";

const round2 = (value: number): number => Math.round(value * 100) / 100;

const EVENT_DATE_CONDITION = `(
    e.fecha_entrega BETWEEN :startDate AND :endDate
    OR e.fecha_recoleccion BETWEEN :startDate AND :endDate
    OR e.fecha_evento BETWEEN :startDate AND :endDate
)`;

const DETAIL_LINE_TOTAL_SQL = `(
    de.cantidad * COALESCE(de.precio_producto, 0)
    * CASE WHEN COALESCE(de.dias, 0) > 0 THEN de.dias ELSE 1 END
    * (1 - COALESCE(de.descuento, 0) / 100)
)`;

const INCOME_AMOUNT_SQL = `CAST(
    REPLACE(
        COALESCE(
            NULLIF(TRIM(ie.importe_real), ''),
            NULLIF(TRIM(ie.importe), ''),
            '0'
        ),
        ',',
        ''
    ) AS DECIMAL(14,2)
)`;

const INCOME_DATE_CONDITION = `(
    (TRIM(ie.fecha) <> '' AND ie.fecha BETWEEN :startDate AND :endDate)
    OR (TRIM(ie.fecha) = '' AND DATE(ie.created_at) BETWEEN :startDate AND :endDate)
)`;

export class ReportsRepositoryMySQL implements IReportsRepository {
    async getSummary(range: ReportDateRange): Promise<ReportSummaryResult> {
        const params = { startDate: range.startDate, endDate: range.endDate };

        const [
            [eventRows],
            [eventAmountRows],
            [incomeRows],
            [lossRows],
            [clientRows],
            [companyRows],
        ] = await Promise.all([
            db.query<RowDataPacket[]>(
                `SELECT
                    COUNT(*) AS total_cotizaciones,
                    SUM(CASE WHEN e.estatus IN (2, 3, 5) THEN 1 ELSE 0 END) AS eventos_confirmados,
                    SUM(CASE WHEN e.estatus = 6 THEN 1 ELSE 0 END) AS eventos_finalizados,
                    SUM(CASE WHEN e.estatus = 1 THEN 1 ELSE 0 END) AS eventos_cotizados,
                    SUM(CASE WHEN e.estatus = 0 THEN 1 ELSE 0 END) AS eventos_cancelados
                FROM evento e
                WHERE ${EVENT_DATE_CONDITION}`,
                params
            ),
            db.query<RowDataPacket[]>(
                `SELECT
                    COALESCE(SUM(${DETAIL_LINE_TOTAL_SQL}), 0) AS monto_estimado_eventos
                FROM evento e
                INNER JOIN detalle_evento de ON de.evento_id = e.id
                WHERE ${EVENT_DATE_CONDITION}
                  AND e.estatus IN (2, 3, 5, 6)`,
                params
            ),
            db.query<RowDataPacket[]>(
                `SELECT
                    COALESCE(SUM(CASE WHEN ie.status IN (2, 3) THEN ${INCOME_AMOUNT_SQL} ELSE 0 END), 0) AS ingresos_autorizados,
                    COALESCE(SUM(CASE WHEN ie.status = 1 THEN ${INCOME_AMOUNT_SQL} ELSE 0 END), 0) AS ingresos_pendientes,
                    SUM(CASE WHEN ie.status IN (2, 3) THEN 1 ELSE 0 END) AS count_ingresos_autorizados
                FROM ingreso_evento ie
                WHERE ${INCOME_DATE_CONDITION}`,
                params
            ),
            db.query<RowDataPacket[]>(
                `SELECT
                    COALESCE(SUM(de.cantidad - de.cantidad_recibida), 0) AS total_perdidas_piezas,
                    COALESCE(SUM(
                        (de.cantidad - de.cantidad_recibida)
                        * COALESCE(NULLIF(de.precio_reposicion, 0), NULLIF(p.precio_reposicion, 0), de.precio_producto, 0)
                    ), 0) AS total_perdidas_monto,
                    COUNT(DISTINCT e.id) AS eventos_con_perdida
                FROM evento e
                INNER JOIN detalle_evento de ON de.evento_id = e.id
                LEFT JOIN producto p ON p.id = de.producto_id
                WHERE ${EVENT_DATE_CONDITION}
                  AND (e.estatus = 6 OR e.status_recibido = 1)
                  AND de.cantidad > de.cantidad_recibida`,
                params
            ),
            db.query<RowDataPacket[]>(
                `SELECT COUNT(*) AS nuevos_clientes
                FROM persona_fisica
                WHERE DATE(created_at) BETWEEN :startDate AND :endDate`,
                params
            ),
            db.query<RowDataPacket[]>(
                `SELECT COUNT(*) AS nuevas_empresas
                FROM empresas
                WHERE DATE(created_at) BETWEEN :startDate AND :endDate`,
                params
            ),
        ]);

        const ev: Record<string, any> = eventRows[0] || {};
        const evAmt: Record<string, any> = eventAmountRows[0] || {};
        const inc: Record<string, any> = incomeRows[0] || {};
        const loss: Record<string, any> = lossRows[0] || {};
        const cli: Record<string, any> = clientRows[0] || {};
        const comp: Record<string, any> = companyRows[0] || {};

        const totalCotizaciones = Number(ev.total_cotizaciones || 0);
        const confirmados = Number(ev.eventos_confirmados || 0);
        const finalizados = Number(ev.eventos_finalizados || 0);
        const confirmadosFinalizados = confirmados + finalizados;

        return {
            range,
            kpis: {
                total_cotizaciones: totalCotizaciones,
                eventos_confirmados: confirmados,
                eventos_finalizados: finalizados,
                eventos_confirmados_finalizados: confirmadosFinalizados,
                eventos_cotizados: Number(ev.eventos_cotizados || 0),
                eventos_cancelados: Number(ev.eventos_cancelados || 0),
                tasa_conversion:
                    totalCotizaciones > 0
                        ? round2((confirmadosFinalizados / totalCotizaciones) * 100)
                        : 0,
                monto_estimado_eventos: round2(Number(evAmt.monto_estimado_eventos || 0)),
                ingresos_autorizados: round2(Number(inc.ingresos_autorizados || 0)),
                ingresos_pendientes: round2(Number(inc.ingresos_pendientes || 0)),
                count_ingresos_autorizados: Number(inc.count_ingresos_autorizados || 0),
                total_perdidas_piezas: Number(loss.total_perdidas_piezas || 0),
                total_perdidas_monto: round2(Number(loss.total_perdidas_monto || 0)),
                eventos_con_perdida: Number(loss.eventos_con_perdida || 0),
                nuevos_clientes: Number(cli.nuevos_clientes || 0),
                nuevas_empresas: Number(comp.nuevas_empresas || 0),
            },
        };
    }

    async getSalesBySolver(filters: SalesBySolverFilters): Promise<SalesBySolverResult> {
        const dateBy: SolverDateBy = filters.dateBy === "quote" ? "quote" : "event";
        const dateCondition =
            dateBy === "quote"
                ? `e.fecha_cotizacion BETWEEN :startDate AND :endDate`
                : EVENT_DATE_CONDITION;

        const params: Record<string, any> = {
            startDate: filters.startDate,
            endDate: filters.endDate,
        };

        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT
                e.agente_id,
                COALESCE(NULLIF(TRIM(u.name), ''), CONCAT('Agente #', e.agente_id)) AS agente_nombre,
                COUNT(e.id) AS total_eventos,
                SUM(CASE WHEN e.estatus = 1 THEN 1 ELSE 0 END) AS cotizados,
                SUM(CASE WHEN e.estatus IN (2, 3, 5) THEN 1 ELSE 0 END) AS confirmados,
                SUM(CASE WHEN e.estatus = 6 THEN 1 ELSE 0 END) AS finalizados,
                SUM(CASE WHEN e.estatus = 0 THEN 1 ELSE 0 END) AS cancelados,
                SUM(CASE WHEN e.status_pago = 1 THEN 1 ELSE 0 END) AS pagados,
                COALESCE(SUM(CASE WHEN e.estatus IN (2, 3, 5, 6) THEN COALESCE(det.monto_evento, 0) ELSE 0 END), 0) AS monto_confirmado,
                COALESCE(SUM(CASE WHEN e.estatus = 1 THEN COALESCE(det.monto_evento, 0) ELSE 0 END), 0) AS monto_cotizado,
                COALESCE(SUM(CASE WHEN e.estatus IN (2, 3, 5, 6) THEN COALESCE(det.piezas_evento, 0) ELSE 0 END), 0) AS total_piezas
            FROM evento e
            LEFT JOIN users u ON u.id = e.agente_id
            LEFT JOIN (
                SELECT
                    de.evento_id,
                    SUM(${DETAIL_LINE_TOTAL_SQL}) AS monto_evento,
                    SUM(de.cantidad) AS piezas_evento
                FROM detalle_evento de
                GROUP BY de.evento_id
            ) det ON det.evento_id = e.id
            WHERE ${dateCondition}
            GROUP BY e.agente_id, u.name
            ORDER BY monto_confirmado DESC, total_eventos DESC`,
            params
        );

        const solvers = rows.map(ReportsMapper.toSalesBySolverRow);

        const totalsRaw = solvers.reduce(
            (acc, s) => {
                acc.total_eventos += s.total_eventos;
                acc.cotizados += s.cotizados;
                acc.confirmados += s.confirmados;
                acc.finalizados += s.finalizados;
                acc.cancelados += s.cancelados;
                acc.pagados += s.pagados;
                acc.monto_confirmado += s.monto_confirmado;
                acc.monto_cotizado += s.monto_cotizado;
                acc.total_piezas += s.total_piezas;
                return acc;
            },
            {
                total_eventos: 0,
                cotizados: 0,
                confirmados: 0,
                finalizados: 0,
                cancelados: 0,
                pagados: 0,
                monto_confirmado: 0,
                monto_cotizado: 0,
                total_piezas: 0,
            }
        );

        let events: SolverEventDetailRow[] | undefined;

        if (filters.agenteId && filters.agenteId > 0) {
            const detailParams: Record<string, any> = {
                startDate: filters.startDate,
                endDate: filters.endDate,
                agenteId: filters.agenteId,
            };

            let statusClause = "";
            switch (filters.status) {
                case "cancelados":
                    statusClause = "AND e.estatus = 0";
                    break;
                case "cotizados":
                    statusClause = "AND e.estatus = 1";
                    break;
                case "confirmados":
                    statusClause = "AND e.estatus IN (2, 3, 5)";
                    break;
                case "finalizados":
                    statusClause = "AND e.estatus = 6";
                    break;
                case "pagados":
                    statusClause = "AND e.status_pago = 1";
                    break;
                default:
                    statusClause = "";
                    break;
            }

            const [detailRows] = await db.query<RowDataPacket[]>(
                `SELECT
                    e.id AS evento_id,
                    COALESCE(NULLIF(TRIM(pf.full_name), ''), 'Sin cliente') AS cliente_nombre,
                    COALESCE(TRIM(emp.empresa), '') AS empresa,
                    e.estatus,
                    COALESCE(e.status_pago, 0) AS status_pago,
                    e.fecha_evento,
                    e.fecha_entrega,
                    e.fecha_recoleccion,
                    e.fecha_cotizacion,
                    COALESCE(e.tipo_venta, 1) AS tipo_venta,
                    COALESCE(det.monto_evento, 0) AS monto_total
                FROM evento e
                LEFT JOIN persona_fisica pf ON pf.id = e.cliente_id
                LEFT JOIN empresas emp ON emp.id = pf.empresa_id
                LEFT JOIN (
                    SELECT
                        de.evento_id,
                        SUM(${DETAIL_LINE_TOTAL_SQL}) AS monto_evento
                    FROM detalle_evento de
                    GROUP BY de.evento_id
                ) det ON det.evento_id = e.id
                WHERE ${dateCondition}
                  AND e.agente_id = :agenteId
                  ${statusClause}
                ORDER BY e.id DESC
                LIMIT 200`,
                detailParams
            );

            events = detailRows.map(ReportsMapper.toSolverEventDetailRow);
        }

        const converted = totalsRaw.confirmados + totalsRaw.finalizados;

        return {
            range: { startDate: filters.startDate, endDate: filters.endDate },
            dateBy,
            solvers,
            ...(events !== undefined ? { events } : {}),
            totals: {
                ...totalsRaw,
                monto_confirmado: round2(totalsRaw.monto_confirmado),
                monto_cotizado: round2(totalsRaw.monto_cotizado),
                tasa_conversion:
                    totalsRaw.total_eventos > 0
                        ? round2((converted / totalsRaw.total_eventos) * 100)
                        : 0,
            },
        };
    }

    async getTopProducts(filters: TopProductsFilters): Promise<TopProductsResult> {
        const mode: TopProductsMode = filters.mode || "rentados";
        const limit = Math.min(Math.max(Number(filters.limit) || 50, 1), 200);

        let statusClause = "AND e.estatus IN (2, 3, 5, 6)";
        if (mode === "liquidados") {
            statusClause = "AND e.status_pago = 1";
        } else if (mode === "cotizados") {
            statusClause = "AND e.estatus = 1";
        } else if (mode === "todos") {
            statusClause = "AND e.estatus <> 0";
        }

        const params: Record<string, any> = {
            startDate: filters.startDate,
            endDate: filters.endDate,
            limit,
        };

        let extraWhere = "";
        if (filters.categoriaId && filters.categoriaId > 0) {
            extraWhere += " AND p.categoria_producto_id = :categoriaId";
            params.categoriaId = filters.categoriaId;
        }
        if (filters.search && filters.search.trim()) {
            extraWhere += " AND (p.producto LIKE :search OR p.clave LIKE :search)";
            params.search = `%${filters.search.trim()}%`;
        }

        const [[rows], [catRows]] = await Promise.all([
            db.query<RowDataPacket[]>(
                `SELECT
                    p.id AS producto_id,
                    COALESCE(TRIM(p.clave), '') AS clave,
                    COALESCE(TRIM(p.producto), CONCAT('Producto #', p.id)) AS producto,
                    p.categoria_producto_id AS categoria_id,
                    COALESCE(TRIM(cp.categoria), 'Sin categoría') AS categoria,
                    SUM(de.cantidad) AS total_piezas,
                    COUNT(DISTINCT de.evento_id) AS total_eventos,
                    SUM(${DETAIL_LINE_TOTAL_SQL}) AS monto_total,
                    COALESCE(p.stock, 0) AS stock_actual
                FROM evento e
                INNER JOIN detalle_evento de ON de.evento_id = e.id
                INNER JOIN producto p ON p.id = de.producto_id
                LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
                WHERE ${EVENT_DATE_CONDITION}
                  ${statusClause}
                  ${extraWhere}
                GROUP BY p.id, p.clave, p.producto, p.categoria_producto_id, cp.categoria, p.stock
                ORDER BY total_piezas DESC, monto_total DESC
                LIMIT :limit`,
                params
            ),
            db.query<RowDataPacket[]>(
                `SELECT id, TRIM(categoria) AS categoria
                FROM categoria_producto
                WHERE status = 1
                ORDER BY categoria ASC`
            ),
        ]);

        const items = rows.map(ReportsMapper.toTopProductRow);
        const categories: ProductCategoryOption[] = catRows.map((r) => ({
            id: Number(r.id),
            categoria: String(r.categoria || "").trim(),
        }));

        const totalPiezas = items.reduce((sum, i) => sum + i.total_piezas, 0);
        const montoTotal = round2(items.reduce((sum, i) => sum + i.monto_total, 0));

        return {
            range: { startDate: filters.startDate, endDate: filters.endDate },
            mode,
            items,
            categories,
            totals: {
                total_productos: items.length,
                total_piezas: totalPiezas,
                monto_total: montoTotal,
            },
        };
    }

    async getTopClients(filters: TopClientsFilters): Promise<TopClientsResult> {
        const sortBy = filters.sortBy === "eventos" ? "eventos" : "monto";
        const limit = Math.min(Math.max(Number(filters.limit) || 50, 1), 200);

        const params: Record<string, any> = {
            startDate: filters.startDate,
            endDate: filters.endDate,
            limit,
        };

        let agenteClause = "";
        if (filters.agenteId && filters.agenteId > 0) {
            agenteClause = "AND e.agente_id = :agenteId";
            params.agenteId = filters.agenteId;
        }

        const orderClause =
            sortBy === "eventos"
                ? "ORDER BY conteo_eventos DESC, total_recaudado DESC"
                : "ORDER BY total_recaudado DESC, conteo_eventos DESC";

        const [rows] = await db.query<RowDataPacket[]>(
            `SELECT
                e.cliente_id,
                COALESCE(NULLIF(TRIM(pf.full_name), ''), CONCAT('Cliente #', e.cliente_id)) AS nombre,
                COALESCE(TRIM(emp.empresa), '') AS empresa,
                COALESCE(TRIM(pf.email), '') AS email,
                COALESCE(TRIM(pf.num_tel), '') AS telefono,
                COALESCE(TRIM(MAX(u.name)), '') AS agente_nombre,
                COUNT(e.id) AS conteo_eventos,
                COALESCE(SUM(COALESCE(det.monto_evento, 0)), 0) AS total_recaudado,
                MAX(NULLIF(e.fecha_evento, '')) AS ultimo_evento
            FROM evento e
            LEFT JOIN persona_fisica pf ON pf.id = e.cliente_id
            LEFT JOIN empresas emp ON emp.id = pf.empresa_id
            LEFT JOIN users u ON u.id = e.agente_id
            LEFT JOIN (
                SELECT
                    de.evento_id,
                    SUM(${DETAIL_LINE_TOTAL_SQL}) AS monto_evento
                FROM detalle_evento de
                GROUP BY de.evento_id
            ) det ON det.evento_id = e.id
            WHERE ${EVENT_DATE_CONDITION}
              AND e.estatus IN (2, 3, 5, 6)
              AND e.cliente_id > 0
              ${agenteClause}
            GROUP BY e.cliente_id, pf.full_name, emp.empresa, pf.email, pf.num_tel
            ${orderClause}
            LIMIT :limit`,
            params
        );

        const items = rows.map(ReportsMapper.toTopClientRow);
        const totalEventos = items.reduce((sum, i) => sum + i.conteo_eventos, 0);
        const totalRecaudado = round2(items.reduce((sum, i) => sum + i.total_recaudado, 0));

        return {
            range: { startDate: filters.startDate, endDate: filters.endDate },
            sortBy,
            items,
            totals: {
                total_clientes: items.length,
                total_eventos: totalEventos,
                total_recaudado: totalRecaudado,
            },
        };
    }

    async getProductsLosses(filters: ProductsLossesFilters): Promise<ProductsLossesResult> {
        const limit = Math.min(Math.max(Number(filters.limit) || 100, 1), 300);
        const params = {
            startDate: filters.startDate,
            endDate: filters.endDate,
            limit,
        };

        const [[productRows], [eventRows]] = await Promise.all([
            db.query<RowDataPacket[]>(
                `SELECT
                    p.id AS producto_id,
                    COALESCE(TRIM(p.clave), '') AS clave,
                    COALESCE(TRIM(p.producto), CONCAT('Producto #', p.id)) AS producto,
                    COALESCE(TRIM(cp.categoria), 'Sin categoría') AS categoria,
                    SUM(de.cantidad) AS piezas_rentadas,
                    SUM(de.cantidad_recibida) AS piezas_recibidas,
                    SUM(de.cantidad - de.cantidad_recibida) AS total_perdido,
                    COUNT(DISTINCT e.id) AS eventos_afectados,
                    SUM(
                        (de.cantidad - de.cantidad_recibida)
                        * COALESCE(NULLIF(de.precio_reposicion, 0), NULLIF(p.precio_reposicion, 0), de.precio_producto, 0)
                    ) AS monto_perdido
                FROM evento e
                INNER JOIN detalle_evento de ON de.evento_id = e.id
                INNER JOIN producto p ON p.id = de.producto_id
                LEFT JOIN categoria_producto cp ON cp.id = p.categoria_producto_id
                WHERE ${EVENT_DATE_CONDITION}
                  AND (e.estatus = 6 OR e.status_recibido = 1)
                  AND de.cantidad > de.cantidad_recibida
                GROUP BY p.id, p.clave, p.producto, cp.categoria
                ORDER BY total_perdido DESC, monto_perdido DESC
                LIMIT :limit`,
                params
            ),
            db.query<RowDataPacket[]>(
                `SELECT
                    e.id AS evento_id,
                    e.estatus,
                    COALESCE(e.status_recibido, 0) AS status_recibido,
                    e.fecha_evento,
                    e.fecha_entrega,
                    e.fecha_recoleccion,
                    COALESCE(e.tipo_venta, 1) AS tipo_venta,
                    COALESCE(NULLIF(TRIM(pf.full_name), ''), 'Sin cliente') AS cliente,
                    COALESCE(TRIM(emp.empresa), '') AS empresa,
                    COALESCE(NULLIF(TRIM(u.name), ''), 'Sin asignar') AS agente,
                    COALESCE(NULLIF(TRIM(te.evento), ''), 'Evento') AS tipo_evento,
                    COALESCE(loss.piezas_perdidas, 0) AS piezas_perdidas,
                    COALESCE(loss.monto_perdido, 0) AS monto_perdido
                FROM evento e
                LEFT JOIN persona_fisica pf ON pf.id = e.cliente_id
                LEFT JOIN empresas emp ON emp.id = pf.empresa_id
                LEFT JOIN users u ON u.id = e.agente_id
                LEFT JOIN tipo_evento te ON te.id = e.tipo_evento
                LEFT JOIN (
                    SELECT
                        de.evento_id,
                        SUM(de.cantidad - de.cantidad_recibida) AS piezas_perdidas,
                        SUM(
                            (de.cantidad - de.cantidad_recibida)
                            * COALESCE(NULLIF(de.precio_reposicion, 0), NULLIF(p.precio_reposicion, 0), de.precio_producto, 0)
                        ) AS monto_perdido
                    FROM detalle_evento de
                    LEFT JOIN producto p ON p.id = de.producto_id
                    WHERE de.cantidad > de.cantidad_recibida
                    GROUP BY de.evento_id
                ) loss ON loss.evento_id = e.id
                WHERE ${EVENT_DATE_CONDITION}
                  AND (e.status_recibido = 1 OR (e.estatus = 6 AND COALESCE(loss.piezas_perdidas, 0) > 0))
                ORDER BY e.id DESC
                LIMIT :limit`,
                params
            ),
        ]);

        const products = productRows.map(ReportsMapper.toProductLossRow);
        const events = eventRows.map(ReportsMapper.toLossNoteEventRow);

        const totalPiezasPerdidas = products.reduce((s, p) => s + p.total_perdido, 0);
        const totalMontoPerdido = round2(products.reduce((s, p) => s + p.monto_perdido, 0));

        return {
            range: { startDate: filters.startDate, endDate: filters.endDate },
            products,
            events,
            totals: {
                total_piezas_perdidas: totalPiezasPerdidas,
                total_monto_perdido: totalMontoPerdido,
                total_productos_afectados: products.length,
                total_eventos_con_perdida: events.length,
            },
        };
    }

    async getPaymentMethods(range: ReportDateRange): Promise<PaymentMethodsResult> {
        const params = { startDate: range.startDate, endDate: range.endDate };

        const [[incomeMethodRows], [incomeTypeRows], [eventPaymentRows]] = await Promise.all([
            db.query<RowDataPacket[]>(
                `SELECT
                    COALESCE(ie.forma_pago, 0) AS forma_pago,
                    COUNT(*) AS total_registros,
                    COALESCE(SUM(CASE WHEN ie.status IN (2, 3) THEN ${INCOME_AMOUNT_SQL} ELSE 0 END), 0) AS monto_autorizado,
                    COALESCE(SUM(CASE WHEN ie.status = 1 THEN ${INCOME_AMOUNT_SQL} ELSE 0 END), 0) AS monto_pendiente,
                    COALESCE(SUM(CASE WHEN ie.status = 0 THEN ${INCOME_AMOUNT_SQL} ELSE 0 END), 0) AS monto_rechazado,
                    COALESCE(SUM(${INCOME_AMOUNT_SQL}), 0) AS monto_total
                FROM ingreso_evento ie
                WHERE ${INCOME_DATE_CONDITION}
                GROUP BY ie.forma_pago
                ORDER BY monto_total DESC`,
                params
            ),
            db.query<RowDataPacket[]>(
                `SELECT
                    COALESCE(NULLIF(TRIM(ie.tipo_ingreso), ''), 'Sin tipo') AS tipo_ingreso,
                    COUNT(*) AS total_registros,
                    COALESCE(SUM(CASE WHEN ie.status IN (2, 3) THEN ${INCOME_AMOUNT_SQL} ELSE 0 END), 0) AS monto_autorizado,
                    COALESCE(SUM(CASE WHEN ie.status = 1 THEN ${INCOME_AMOUNT_SQL} ELSE 0 END), 0) AS monto_pendiente,
                    COALESCE(SUM(${INCOME_AMOUNT_SQL}), 0) AS monto_total
                FROM ingreso_evento ie
                WHERE ${INCOME_DATE_CONDITION}
                GROUP BY ie.tipo_ingreso
                ORDER BY monto_total DESC`,
                params
            ),
            db.query<RowDataPacket[]>(
                `SELECT
                    COALESCE(e.tipo_pago, 0) AS tipo_pago,
                    COUNT(e.id) AS total_eventos,
                    COALESCE(SUM(COALESCE(det.monto_evento, 0)), 0) AS monto_estimado
                FROM evento e
                LEFT JOIN (
                    SELECT
                        de.evento_id,
                        SUM(${DETAIL_LINE_TOTAL_SQL}) AS monto_evento
                    FROM detalle_evento de
                    GROUP BY de.evento_id
                ) det ON det.evento_id = e.id
                WHERE ${EVENT_DATE_CONDITION}
                  AND e.estatus <> 0
                GROUP BY e.tipo_pago
                ORDER BY monto_estimado DESC, total_eventos DESC`,
                params
            ),
        ]);

        const grandIncomeTotal = incomeMethodRows.reduce(
            (sum, r) => sum + Number(r.monto_total || 0),
            0
        );

        const byIncomeMethod: PaymentMethodIncomeRow[] = incomeMethodRows.map((r) => {
            const formaPago = Number(r.forma_pago || 0);
            const montoTotal = round2(Number(r.monto_total || 0));
            return {
                forma_pago: formaPago,
                metodo_nombre: getIncomeFormaPagoLabel(formaPago),
                total_registros: Number(r.total_registros || 0),
                monto_autorizado: round2(Number(r.monto_autorizado || 0)),
                monto_pendiente: round2(Number(r.monto_pendiente || 0)),
                monto_rechazado: round2(Number(r.monto_rechazado || 0)),
                monto_total: montoTotal,
                porcentaje:
                    grandIncomeTotal > 0 ? round2((montoTotal / grandIncomeTotal) * 100) : 0,
            };
        });

        const byIncomeType: PaymentIncomeTypeRow[] = incomeTypeRows.map((r) => ({
            tipo_ingreso: String(r.tipo_ingreso || "Sin tipo"),
            total_registros: Number(r.total_registros || 0),
            monto_autorizado: round2(Number(r.monto_autorizado || 0)),
            monto_pendiente: round2(Number(r.monto_pendiente || 0)),
            monto_total: round2(Number(r.monto_total || 0)),
        }));

        const grandEventTotal = eventPaymentRows.reduce(
            (sum, r) => sum + Number(r.monto_estimado || 0),
            0
        );

        const byEventPaymentType: PaymentEventTypeRow[] = eventPaymentRows.map((r) => {
            const tipoPago = Number(r.tipo_pago || 0);
            const montoEstimado = round2(Number(r.monto_estimado || 0));
            return {
                tipo_pago: tipoPago,
                metodo_nombre: getEventTipoPagoLabel(tipoPago),
                total_eventos: Number(r.total_eventos || 0),
                monto_estimado: montoEstimado,
                porcentaje:
                    grandEventTotal > 0 ? round2((montoEstimado / grandEventTotal) * 100) : 0,
            };
        });

        return {
            range,
            byIncomeMethod,
            byIncomeType,
            byEventPaymentType,
            totals: {
                total_ingresos_autorizados: round2(
                    byIncomeMethod.reduce((s, r) => s + r.monto_autorizado, 0)
                ),
                total_ingresos_pendientes: round2(
                    byIncomeMethod.reduce((s, r) => s + r.monto_pendiente, 0)
                ),
                total_ingresos_rechazados: round2(
                    byIncomeMethod.reduce((s, r) => s + r.monto_rechazado, 0)
                ),
                total_registros_ingresos: byIncomeMethod.reduce(
                    (s, r) => s + r.total_registros,
                    0
                ),
                total_eventos: byEventPaymentType.reduce((s, r) => s + r.total_eventos, 0),
                total_monto_eventos: round2(grandEventTotal),
            },
        };
    }

    async getLoginAttempts(filters: LoginAttemptsFilters): Promise<LoginAttemptsResult> {
        const limit = Math.min(Math.max(Number(filters.limit) || 150, 1), 500);
        const params: Record<string, any> = {
            startDate: filters.startDate,
            endDate: filters.endDate,
            limit,
        };

        let whereClause = "WHERE DATE(la.created_at) BETWEEN :startDate AND :endDate";
        if (filters.status === "success" || filters.status === "failed") {
            whereClause += " AND la.status = :status";
            params.status = filters.status;
        }
        if (filters.search && filters.search.trim()) {
            whereClause +=
                " AND (la.email LIKE :search OR la.ip_address LIKE :search OR u.name LIKE :search)";
            params.search = `%${filters.search.trim()}%`;
        }

        try {
            const [[rows], [summaryRows]] = await Promise.all([
                db.query<RowDataPacket[]>(
                    `SELECT
                        la.id,
                        la.user_id,
                        u.name AS usuario_nombre,
                        la.email,
                        la.ip_address,
                        la.user_agent,
                        la.status,
                        la.created_at
                    FROM login_attempts la
                    LEFT JOIN users u ON u.id = la.user_id
                    ${whereClause}
                    ORDER BY la.created_at DESC
                    LIMIT :limit`,
                    params
                ),
                db.query<RowDataPacket[]>(
                    `SELECT
                        COUNT(*) AS total,
                        SUM(CASE WHEN la.status = 'success' THEN 1 ELSE 0 END) AS success,
                        SUM(CASE WHEN la.status = 'failed' THEN 1 ELSE 0 END) AS failed,
                        COUNT(DISTINCT la.ip_address) AS unique_ips,
                        COUNT(DISTINCT NULLIF(TRIM(la.email), '')) AS unique_emails
                    FROM login_attempts la
                    LEFT JOIN users u ON u.id = la.user_id
                    ${whereClause}`,
                    params
                ),
            ]);

            const sum: Record<string, any> = summaryRows[0] || {};
            return {
                range: { startDate: filters.startDate, endDate: filters.endDate },
                tableAvailable: true,
                items: rows.map(ReportsMapper.toLoginAttemptRow),
                summary: {
                    total: Number(sum.total || 0),
                    success: Number(sum.success || 0),
                    failed: Number(sum.failed || 0),
                    unique_ips: Number(sum.unique_ips || 0),
                    unique_emails: Number(sum.unique_emails || 0),
                },
            };
        } catch (error: any) {
            if (error?.code === "ER_NO_SUCH_TABLE" || error?.errno === 1146) {
                return {
                    range: { startDate: filters.startDate, endDate: filters.endDate },
                    tableAvailable: false,
                    items: [],
                    summary: {
                        total: 0,
                        success: 0,
                        failed: 0,
                        unique_ips: 0,
                        unique_emails: 0,
                    },
                };
            }
            throw error;
        }
    }
}
