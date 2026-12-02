import React from 'react';
import {
    formatCurrencyMXN,
    formatNumber,
    formatPercent,
} from '../services/reports.service';

export default function SummaryKpiCards({ kpis, loading }) {
    const safe = kpis || {};

    return (
        <div className="rep-kpi-grid">
            <div className="rep-kpi-card">
                <div className="rep-kpi-icon primary">
                    <i className="bi bi-file-earmark-text"></i>
                </div>
                <div className="rep-kpi-body">
                    <div className="rep-kpi-label">Cotizaciones del periodo</div>
                    <div className="rep-kpi-value">
                        {loading ? '—' : formatNumber(safe.total_cotizaciones)}
                    </div>
                    <div className="rep-kpi-meta">
                        Conversión: <strong>{formatPercent(safe.tasa_conversion)}</strong> ·{' '}
                        {formatNumber(safe.eventos_cancelados)} cancelados
                    </div>
                </div>
            </div>

            <div className="rep-kpi-card">
                <div className="rep-kpi-icon info">
                    <i className="bi bi-calendar-check"></i>
                </div>
                <div className="rep-kpi-body">
                    <div className="rep-kpi-label">Confirmados y finalizados</div>
                    <div className="rep-kpi-value">
                        {loading ? '—' : formatNumber(safe.eventos_confirmados_finalizados)}
                    </div>
                    <div className="rep-kpi-meta">
                        Estimado: <strong>{formatCurrencyMXN(safe.monto_estimado_eventos)}</strong>
                    </div>
                </div>
            </div>

            <div className="rep-kpi-card">
                <div className="rep-kpi-icon success">
                    <i className="bi bi-cash-coin"></i>
                </div>
                <div className="rep-kpi-body">
                    <div className="rep-kpi-label">Ingresos autorizados</div>
                    <div className="rep-kpi-value">
                        {loading ? '—' : formatCurrencyMXN(safe.ingresos_autorizados)}
                    </div>
                    <div className="rep-kpi-meta">
                        {formatNumber(safe.count_ingresos_autorizados)} pagos · Pendiente:{' '}
                        {formatCurrencyMXN(safe.ingresos_pendientes)}
                    </div>
                </div>
            </div>

            <div className="rep-kpi-card">
                <div className="rep-kpi-icon danger">
                    <i className="bi bi-exclamation-triangle"></i>
                </div>
                <div className="rep-kpi-body">
                    <div className="rep-kpi-label">Pérdidas / Faltantes</div>
                    <div className="rep-kpi-value">
                        {loading ? '—' : `${formatNumber(safe.total_perdidas_piezas)} pzas`}
                    </div>
                    <div className="rep-kpi-meta">
                        {formatCurrencyMXN(safe.total_perdidas_monto)} ·{' '}
                        {formatNumber(safe.eventos_con_perdida)} eventos
                    </div>
                </div>
            </div>

            <div className="rep-kpi-card">
                <div className="rep-kpi-icon purple">
                    <i className="bi bi-person-plus"></i>
                </div>
                <div className="rep-kpi-body">
                    <div className="rep-kpi-label">Nuevos clientes</div>
                    <div className="rep-kpi-value">
                        {loading ? '—' : formatNumber(safe.nuevos_clientes)}
                    </div>
                    <div className="rep-kpi-meta">
                        {formatNumber(safe.nuevas_empresas)} nuevas empresas registradas
                    </div>
                </div>
            </div>
        </div>
    );
}
