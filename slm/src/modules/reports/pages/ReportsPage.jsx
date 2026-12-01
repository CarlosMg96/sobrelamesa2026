import React, { useCallback, useEffect, useRef, useState } from 'react';
import { showToast } from '../../../shared/utils/alerts';
import LoginAttemptsTab from '../components/LoginAttemptsTab';
import PaymentMethodsTab from '../components/PaymentMethodsTab';
import ProductsLossesTab from '../components/ProductsLossesTab';
import SalesBySolverTab from '../components/SalesBySolverTab';
import SummaryKpiCards from '../components/SummaryKpiCards';
import TopClientsTab from '../components/TopClientsTab';
import TopProductsTab from '../components/TopProductsTab';
import {
    DATE_PRESETS,
    exportRowsToCsv,
    getDateRangeForPreset,
    getReportsSummaryService,
} from '../services/reports.service';
import '../styles/reports.css';

const REPORT_TABS = [
    { key: 'sales_by_solver', label: 'Ventas por Table Solver', icon: 'bi-people' },
    { key: 'top_products', label: 'Top Productos', icon: 'bi-box-seam' },
    { key: 'top_clients', label: 'Top Clientes', icon: 'bi-award' },
    { key: 'products_losses', label: 'Notas de Pérdida', icon: 'bi-exclamation-triangle' },
    { key: 'payment_methods', label: 'Métodos de Pago', icon: 'bi-credit-card' },
    { key: 'login_attempts', label: 'Accesos / Login', icon: 'bi-shield-lock' },
];

export default function ReportsPage() {
    const initialRange = getDateRangeForPreset('this_month');

    const [preset, setPreset] = useState('this_month');
    const [startDate, setStartDate] = useState(initialRange.startDate);
    const [endDate, setEndDate] = useState(initialRange.endDate);
    const [activeTab, setActiveTab] = useState('sales_by_solver');
    const [refreshKey, setRefreshKey] = useState(0);

    const [summaryKpis, setSummaryKpis] = useState(null);
    const [summaryLoading, setSummaryLoading] = useState(false);

    // Holds latest rows of active tab for instant CSV export
    const activeDataRef = useRef(null);

    const handleError = useCallback((msg) => {
        showToast(msg || 'Ocurrió un error al consultar el reporte', 'error');
    }, []);

    const handleDataLoaded = useCallback((payload) => {
        activeDataRef.current = payload;
    }, []);

    const fetchSummary = useCallback(async () => {
        setSummaryLoading(true);
        try {
            const res = await getReportsSummaryService({ startDate, endDate });
            setSummaryKpis(res?.data?.kpis || null);
        } catch (err) {
            handleError('No se pudo cargar el resumen KPI del periodo');
        } finally {
            setSummaryLoading(false);
        }
    }, [startDate, endDate, handleError]);

    useEffect(() => {
        fetchSummary();
    }, [fetchSummary, refreshKey]);

    const handlePresetClick = (presetKey) => {
        setPreset(presetKey);
        if (presetKey !== 'custom') {
            const nextRange = getDateRangeForPreset(presetKey);
            setStartDate(nextRange.startDate);
            setEndDate(nextRange.endDate);
        }
    };

    const handleStartDateChange = (value) => {
        setPreset('custom');
        setStartDate(value);
    };

    const handleEndDateChange = (value) => {
        setPreset('custom');
        setEndDate(value);
    };

    const handleTabChange = (tabKey) => {
        activeDataRef.current = null;
        setActiveTab(tabKey);
    };

    const handleExportCsv = () => {
        const data = activeDataRef.current;
        const suffix = `${startDate}_a_${endDate}`;
        let exported = false;

        if (activeTab === 'sales_by_solver' && Array.isArray(data)) {
            exported = exportRowsToCsv(
                `reporte_ventas_table_solver_${suffix}.csv`,
                [
                    { key: 'agente_nombre', label: 'Table Solver' },
                    { key: 'total_eventos', label: 'Total Eventos' },
                    { key: 'cotizados', label: 'Cotizados' },
                    { key: 'confirmados', label: 'Confirmados' },
                    { key: 'finalizados', label: 'Finalizados' },
                    { key: 'cancelados', label: 'Cancelados' },
                    { key: 'pagados', label: 'Pagados' },
                    { key: 'tasa_conversion', label: 'Conversion (%)' },
                    { key: 'total_piezas', label: 'Piezas' },
                    { key: 'monto_confirmado', label: 'Monto Confirmado (MXN)' },
                    { key: 'monto_cotizado', label: 'Monto Cotizado (MXN)' },
                ],
                data
            );
        } else if (activeTab === 'top_products' && Array.isArray(data)) {
            exported = exportRowsToCsv(
                `reporte_top_productos_${suffix}.csv`,
                [
                    { key: 'clave', label: 'Clave' },
                    { key: 'producto', label: 'Producto' },
                    { key: 'categoria', label: 'Categoria' },
                    { key: 'total_piezas', label: 'Piezas' },
                    { key: 'total_eventos', label: 'Eventos' },
                    { key: 'stock_actual', label: 'Stock Actual' },
                    { key: 'precio_promedio', label: 'Precio Promedio (MXN)' },
                    { key: 'monto_total', label: 'Monto Total (MXN)' },
                ],
                data
            );
        } else if (activeTab === 'top_clients' && Array.isArray(data)) {
            exported = exportRowsToCsv(
                `reporte_top_clientes_${suffix}.csv`,
                [
                    { key: 'nombre', label: 'Cliente' },
                    { key: 'empresa', label: 'Empresa' },
                    { key: 'email', label: 'Correo' },
                    { key: 'telefono', label: 'Telefono' },
                    { key: 'agente_nombre', label: 'Table Solver' },
                    { key: 'conteo_eventos', label: 'Eventos' },
                    { key: 'ticket_promedio', label: 'Ticket Promedio (MXN)' },
                    { key: 'ultimo_evento', label: 'Ultimo Evento' },
                    { key: 'total_recaudado', label: 'Total Recaudado (MXN)' },
                ],
                data
            );
        } else if (activeTab === 'products_losses' && data) {
            if (data.viewMode === 'events') {
                exported = exportRowsToCsv(
                    `reporte_eventos_nota_perdida_${suffix}.csv`,
                    [
                        { key: 'evento_id', label: 'Folio Evento' },
                        { key: 'cliente', label: 'Cliente' },
                        { key: 'empresa', label: 'Empresa' },
                        { key: 'tipo_evento', label: 'Tipo Evento' },
                        { key: 'agente', label: 'Table Solver' },
                        { key: 'fecha_evento', label: 'Fecha Evento' },
                        { key: 'piezas_perdidas', label: 'Piezas Perdidas' },
                        { key: 'monto_perdido', label: 'Monto Estimado (MXN)' },
                    ],
                    data.events || []
                );
            } else {
                exported = exportRowsToCsv(
                    `reporte_productos_perdidas_${suffix}.csv`,
                    [
                        { key: 'clave', label: 'Clave' },
                        { key: 'producto', label: 'Producto' },
                        { key: 'categoria', label: 'Categoria' },
                        { key: 'piezas_rentadas', label: 'Piezas Rentadas' },
                        { key: 'piezas_recibidas', label: 'Piezas Recibidas' },
                        { key: 'total_perdido', label: 'Piezas Perdidas' },
                        { key: 'eventos_afectados', label: 'Eventos Afectados' },
                        { key: 'monto_perdido', label: 'Monto Reposicion Est. (MXN)' },
                    ],
                    data.products || []
                );
            }
        } else if (activeTab === 'payment_methods' && data) {
            const rows = (data.byIncomeMethod || []).map((r) => ({
                origen: 'Ingresos',
                metodo: r.metodo_nombre,
                registros: r.total_registros,
                monto_autorizado: r.monto_autorizado,
                monto_pendiente: r.monto_pendiente,
                monto_total: r.monto_total,
                porcentaje: r.porcentaje,
            }));
            const evRows = (data.byEventPaymentType || []).map((r) => ({
                origen: 'Eventos',
                metodo: r.metodo_nombre,
                registros: r.total_eventos,
                monto_autorizado: '',
                monto_pendiente: '',
                monto_total: r.monto_estimado,
                porcentaje: r.porcentaje,
            }));
            exported = exportRowsToCsv(
                `reporte_metodos_pago_${suffix}.csv`,
                [
                    { key: 'origen', label: 'Origen' },
                    { key: 'metodo', label: 'Metodo de Pago' },
                    { key: 'registros', label: 'Registros / Eventos' },
                    { key: 'monto_autorizado', label: 'Monto Autorizado (MXN)' },
                    { key: 'monto_pendiente', label: 'Monto Pendiente (MXN)' },
                    { key: 'monto_total', label: 'Monto Total (MXN)' },
                    { key: 'porcentaje', label: 'Participacion (%)' },
                ],
                [...rows, ...evRows]
            );
        } else if (activeTab === 'login_attempts' && Array.isArray(data)) {
            exported = exportRowsToCsv(
                `reporte_accesos_login_${suffix}.csv`,
                [
                    { key: 'created_at', label: 'Fecha y Hora' },
                    { key: 'usuario_nombre', label: 'Usuario' },
                    { key: 'email', label: 'Correo' },
                    { key: 'ip_address', label: 'IP' },
                    { key: 'status', label: 'Resultado' },
                    { key: 'user_agent', label: 'User Agent' },
                ],
                data
            );
        }

        if (exported) {
            showToast('Reporte exportado en CSV', 'success');
        } else {
            showToast('No hay datos disponibles para exportar en esta vista', 'info');
        }
    };

    return (
        <div className="container-fluid py-3 px-3 px-md-4">
            {/* Header */}
            <div className="rep-page-header">
                <div>
                    <h2 className="rep-page-title">
                        <i className="bi bi-bar-chart-line-fill text-primary"></i>
                        Centro de Reportes
                    </h2>
                    <p className="rep-page-subtitle">
                        Indicadores comerciales, inventario, pérdidas, pagos y accesos por periodo.
                    </p>
                </div>

                <div className="rep-header-actions">
                    <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                        onClick={() => setRefreshKey((k) => k + 1)}
                    >
                        <i className="bi bi-arrow-clockwise me-1"></i>
                        Actualizar
                    </button>
                    <button
                        type="button"
                        className="btn btn-primary btn-sm rounded-pill px-3"
                        onClick={handleExportCsv}
                    >
                        <i className="bi bi-download me-1"></i>
                        Exportar CSV
                    </button>
                </div>
            </div>

            {/* Global Date Range Filter Bar */}
            <div className="filter-section mb-3">
                <div className="rep-date-bar">
                    <div className="rep-preset-group">
                        {DATE_PRESETS.map((p) => (
                            <button
                                key={p.key}
                                type="button"
                                className={`rep-preset-btn ${preset === p.key ? 'active' : ''}`}
                                onClick={() => handlePresetClick(p.key)}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>

                    <div className="rep-date-inputs">
                        <label className="rep-date-field">
                            <span>Desde</span>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => handleStartDateChange(e.target.value)}
                            />
                        </label>
                        <label className="rep-date-field">
                            <span>Hasta</span>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => handleEndDateChange(e.target.value)}
                            />
                        </label>
                    </div>
                </div>
            </div>

            {/* KPI Summary Cards */}
            <SummaryKpiCards kpis={summaryKpis} loading={summaryLoading} />

            {/* Interactive Report Tabs */}
            <div className="rep-tabs-bar" role="tablist">
                {REPORT_TABS.map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tab.key}
                        className={`rep-tab-btn ${activeTab === tab.key ? 'active' : ''}`}
                        onClick={() => handleTabChange(tab.key)}
                    >
                        <i className={`bi ${tab.icon}`}></i>
                        <span>{tab.label}</span>
                    </button>
                ))}
            </div>

            {/* Active Report View */}
            {activeTab === 'sales_by_solver' && (
                <SalesBySolverTab
                    startDate={startDate}
                    endDate={endDate}
                    refreshKey={refreshKey}
                    onDataLoaded={handleDataLoaded}
                    onError={handleError}
                />
            )}

            {activeTab === 'top_products' && (
                <TopProductsTab
                    startDate={startDate}
                    endDate={endDate}
                    refreshKey={refreshKey}
                    onDataLoaded={handleDataLoaded}
                    onError={handleError}
                />
            )}

            {activeTab === 'top_clients' && (
                <TopClientsTab
                    startDate={startDate}
                    endDate={endDate}
                    refreshKey={refreshKey}
                    onDataLoaded={handleDataLoaded}
                    onError={handleError}
                />
            )}

            {activeTab === 'products_losses' && (
                <ProductsLossesTab
                    startDate={startDate}
                    endDate={endDate}
                    refreshKey={refreshKey}
                    onDataLoaded={handleDataLoaded}
                    onError={handleError}
                />
            )}

            {activeTab === 'payment_methods' && (
                <PaymentMethodsTab
                    startDate={startDate}
                    endDate={endDate}
                    refreshKey={refreshKey}
                    onDataLoaded={handleDataLoaded}
                    onError={handleError}
                />
            )}

            {activeTab === 'login_attempts' && (
                <LoginAttemptsTab
                    startDate={startDate}
                    endDate={endDate}
                    refreshKey={refreshKey}
                    onDataLoaded={handleDataLoaded}
                    onError={handleError}
                />
            )}
        </div>
    );
}
