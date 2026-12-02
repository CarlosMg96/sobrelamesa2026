import React, { useCallback, useEffect, useState } from 'react';
import {
    formatCurrencyMXN,
    formatNumber,
    formatPercent,
    getPaymentMethodsService,
} from '../services/reports.service';

export default function PaymentMethodsTab({
    startDate,
    endDate,
    refreshKey,
    onDataLoaded,
    onError,
}) {
    const [loading, setLoading] = useState(false);
    const [byIncomeMethod, setByIncomeMethod] = useState([]);
    const [byIncomeType, setByIncomeType] = useState([]);
    const [byEventPaymentType, setByEventPaymentType] = useState([]);
    const [totals, setTotals] = useState(null);

    const fetchPaymentMethods = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getPaymentMethodsService({ startDate, endDate });
            const payload = res?.data || {};
            const incMethods = payload.byIncomeMethod || [];
            const incTypes = payload.byIncomeType || [];
            const evTypes = payload.byEventPaymentType || [];
            setByIncomeMethod(incMethods);
            setByIncomeType(incTypes);
            setByEventPaymentType(evTypes);
            setTotals(payload.totals || null);
            onDataLoaded?.({
                byIncomeMethod: incMethods,
                byEventPaymentType: evTypes,
            });
        } catch (err) {
            onError?.('Error al cargar resumen por métodos de pago');
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, onDataLoaded, onError]);

    useEffect(() => {
        fetchPaymentMethods();
    }, [fetchPaymentMethods, refreshKey]);

    if (loading) {
        return (
            <div className="slm-table-card">
                <div className="rep-empty-state">
                    <div className="spinner-border spinner-border-sm text-primary me-2" />
                    Cargando resumen de métodos de pago...
                </div>
            </div>
        );
    }

    return (
        <div className="d-flex flex-column gap-3">
            <div className="rep-two-col-grid">
                {/* Ingresos por forma de pago */}
                <div className="rep-section-card">
                    <h6 className="rep-section-title">
                        <span>
                            <i className="bi bi-wallet2 me-2 text-success"></i>
                            Ingresos por Forma de Pago
                        </span>
                        {totals && (
                            <span className="rep-badge rep-badge-success">
                                {formatNumber(totals.total_registros_ingresos)} registros
                            </span>
                        )}
                    </h6>
                    <div className="table-responsive">
                        <table className="table table-custom mb-0">
                            <thead>
                                <tr>
                                    <th>Método</th>
                                    <th className="text-end">Reg.</th>
                                    <th className="text-end">Autorizado</th>
                                    <th className="text-end">Pendiente</th>
                                    <th className="text-end">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {byIncomeMethod.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="rep-empty-state">
                                            Sin ingresos registrados en este periodo.
                                        </td>
                                    </tr>
                                ) : (
                                    byIncomeMethod.map((row) => (
                                        <tr key={row.forma_pago}>
                                            <td>
                                                <div className="fw-semibold">
                                                    {row.metodo_nombre}
                                                </div>
                                                <div className="rep-muted-sub">
                                                    {formatPercent(row.porcentaje)}
                                                </div>
                                                <div className="rep-bar-track">
                                                    <div
                                                        className="rep-bar-fill success"
                                                        style={{ width: `${row.porcentaje}%` }}
                                                    />
                                                </div>
                                            </td>
                                            <td className="text-end">
                                                {formatNumber(row.total_registros)}
                                            </td>
                                            <td className="text-end text-success fw-semibold">
                                                {formatCurrencyMXN(row.monto_autorizado)}
                                            </td>
                                            <td className="text-end text-warning">
                                                {formatCurrencyMXN(row.monto_pendiente)}
                                            </td>
                                            <td className="text-end fw-bold">
                                                {formatCurrencyMXN(row.monto_total)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Ingresos por tipo de ingreso */}
                <div className="rep-section-card">
                    <h6 className="rep-section-title">
                        <span>
                            <i className="bi bi-layers me-2 text-primary"></i>
                            Ingresos por Concepto / Tipo
                        </span>
                    </h6>
                    <div className="table-responsive">
                        <table className="table table-custom mb-0">
                            <thead>
                                <tr>
                                    <th>Tipo de Ingreso</th>
                                    <th className="text-end">Registros</th>
                                    <th className="text-end">Autorizado</th>
                                    <th className="text-end">Pendiente</th>
                                    <th className="text-end">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {byIncomeType.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="rep-empty-state">
                                            Sin movimientos de ingreso en este periodo.
                                        </td>
                                    </tr>
                                ) : (
                                    byIncomeType.map((row) => (
                                        <tr key={row.tipo_ingreso}>
                                            <td className="fw-semibold">{row.tipo_ingreso}</td>
                                            <td className="text-end">
                                                {formatNumber(row.total_registros)}
                                            </td>
                                            <td className="text-end text-success fw-semibold">
                                                {formatCurrencyMXN(row.monto_autorizado)}
                                            </td>
                                            <td className="text-end text-warning">
                                                {formatCurrencyMXN(row.monto_pendiente)}
                                            </td>
                                            <td className="text-end fw-bold">
                                                {formatCurrencyMXN(row.monto_total)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Eventos por tipo de pago */}
            <div className="rep-section-card">
                <h6 className="rep-section-title">
                    <span>
                        <i className="bi bi-credit-card-2-front me-2 text-info"></i>
                        Eventos por Tipo de Pago (No cancelados)
                    </span>
                    {totals && (
                        <span className="rep-badge rep-badge-info">
                            {formatNumber(totals.total_eventos)} eventos ·{' '}
                            {formatCurrencyMXN(totals.total_monto_eventos)}
                        </span>
                    )}
                </h6>
                <div className="table-responsive">
                    <table className="table table-custom mb-0">
                        <thead>
                            <tr>
                                <th>Tipo de Pago</th>
                                <th className="text-end">Eventos</th>
                                <th className="text-end">Participación</th>
                                <th className="text-end">Monto Estimado</th>
                            </tr>
                        </thead>
                        <tbody>
                            {byEventPaymentType.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="rep-empty-state">
                                        No hay eventos en este periodo.
                                    </td>
                                </tr>
                            ) : (
                                byEventPaymentType.map((row) => (
                                    <tr key={row.tipo_pago}>
                                        <td>
                                            <div className="fw-semibold">{row.metodo_nombre}</div>
                                            <div className="rep-bar-track" style={{ maxWidth: '240px' }}>
                                                <div
                                                    className="rep-bar-fill"
                                                    style={{ width: `${row.porcentaje}%` }}
                                                />
                                            </div>
                                        </td>
                                        <td className="text-end">
                                            {formatNumber(row.total_eventos)}
                                        </td>
                                        <td className="text-end">
                                            {formatPercent(row.porcentaje)}
                                        </td>
                                        <td className="text-end fw-bold">
                                            {formatCurrencyMXN(row.monto_estimado)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
