import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { showToast } from '../../../shared/utils/alerts';
import EventTypesManager from '../components/EventTypesManager';
import HolidaysManager from '../components/HolidaysManager';
import PoliciesManager from '../components/PoliciesManager';
import { getSettingsSummaryService } from '../services/settings.service';
import '../styles/settings.css';

const TABS = [
    { id: 'overview', label: 'Resumen', icon: 'bi-grid-1x2-fill' },
    { id: 'holidays', label: 'Días Feriados', icon: 'bi-calendar-x-fill' },
    { id: 'policies', label: 'Políticas', icon: 'bi-file-earmark-text-fill' },
    { id: 'event-types', label: 'Tipos de Evento', icon: 'bi-tags-fill' },
];

export default function SettingsPage() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const initialTab = searchParams.get('tab');
    const [activeTab, setActiveTab] = useState(
        TABS.some((t) => t.id === initialTab) ? initialTab : 'overview'
    );

    const [summary, setSummary] = useState({
        holidays: { totalCurrentYear: 0, blockedCurrentYear: 0, totalAll: 0, blockedAll: 0 },
        policies: { active: 0, total: 0 },
        eventTypes: { active: 0, total: 0 },
    });
    const [loadingSummary, setLoadingSummary] = useState(false);

    const loadSummary = useCallback(async () => {
        setLoadingSummary(true);
        try {
            const res = await getSettingsSummaryService();
            if (res?.data?.summary) {
                setSummary(res.data.summary);
            }
        } catch (err) {
            console.error('Error cargando resumen de configuración:', err);
            showToast(
                err?.response?.data?.message || 'Error al cargar el resumen de configuración',
                'error'
            );
        } finally {
            setLoadingSummary(false);
        }
    }, []);

    useEffect(() => {
        loadSummary();
    }, [loadSummary]);

    const handleSelectTab = (tabId) => {
        setActiveTab(tabId);
        setSearchParams(tabId === 'overview' ? {} : { tab: tabId }, { replace: true });
    };

    const currentYear = new Date().getFullYear();

    return (
        <div className="container-fluid py-3 cfg-page">
            {/* Encabezado */}
            <div className="cfg-page-header">
                <div>
                    <h1 className="cfg-page-title">
                        <i className="bi bi-gear-fill text-primary" />
                        Configuración General
                    </h1>
                    <p className="cfg-page-subtitle">
                        Gestiona los parámetros globales, días feriados, políticas y catálogos administrativos.
                    </p>
                </div>
                <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={loadSummary}
                    disabled={loadingSummary}
                >
                    <i className={`bi bi-arrow-clockwise me-1 ${loadingSummary ? 'cfg-spin' : ''}`} />
                    Actualizar
                </button>
            </div>

            {/* Tabs */}
            <div className="cfg-tabs-bar mb-4" role="tablist">
                {TABS.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tab.id}
                        className={`cfg-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                        onClick={() => handleSelectTab(tab.id)}
                    >
                        <i className={`bi ${tab.icon}`} />
                        <span>{tab.label}</span>
                    </button>
                ))}
            </div>

            {/* Tab: Resumen */}
            {activeTab === 'overview' && (
                <div>
                    {/* KPIs */}
                    <div className="cfg-kpi-grid mb-4">
                        <div className="cfg-kpi-card">
                            <div className="cfg-kpi-icon holidays">
                                <i className="bi bi-calendar-x" />
                            </div>
                            <div>
                                <div className="cfg-kpi-label">Feriados bloqueados ({currentYear})</div>
                                <div className="cfg-kpi-value">
                                    {summary.holidays.blockedCurrentYear}{' '}
                                    <span className="cfg-kpi-sub">
                                        / {summary.holidays.totalCurrentYear} registrados
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="cfg-kpi-card">
                            <div className="cfg-kpi-icon policies">
                                <i className="bi bi-file-earmark-text" />
                            </div>
                            <div>
                                <div className="cfg-kpi-label">Políticas activas</div>
                                <div className="cfg-kpi-value">
                                    {summary.policies.active}{' '}
                                    <span className="cfg-kpi-sub">
                                        / {summary.policies.total} totales
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="cfg-kpi-card">
                            <div className="cfg-kpi-icon types">
                                <i className="bi bi-tags" />
                            </div>
                            <div>
                                <div className="cfg-kpi-label">Tipos de evento activos</div>
                                <div className="cfg-kpi-value">
                                    {summary.eventTypes.active}{' '}
                                    <span className="cfg-kpi-sub">
                                        / {summary.eventTypes.total} totales
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Tarjetas de acceso rápido (paridad con legacy configuracion/index) */}
                    <div className="row g-3">
                        <div className="col-12 col-sm-6 col-lg-4">
                            <button
                                type="button"
                                className="cfg-overview-card"
                                onClick={() => handleSelectTab('holidays')}
                            >
                                <div>
                                    <div className="cfg-overview-icon icon-danger">
                                        <i className="bi bi-calendar-x-fill" />
                                    </div>
                                    <h5 className="fw-bold mb-1">Días Feriados</h5>
                                    <p className="text-muted small mb-0">
                                        Gestiona feriados oficiales de México, bloquea fechas adicionales o configura cargos especiales.
                                    </p>
                                </div>
                                <div className="cfg-overview-link">
                                    Configurar <i className="bi bi-chevron-right ms-1" />
                                </div>
                            </button>
                        </div>

                        <div className="col-12 col-sm-6 col-lg-4">
                            <button
                                type="button"
                                className="cfg-overview-card"
                                onClick={() => handleSelectTab('policies')}
                            >
                                <div>
                                    <div className="cfg-overview-icon icon-primary">
                                        <i className="bi bi-file-earmark-text-fill" />
                                    </div>
                                    <h5 className="fw-bold mb-1">Políticas</h5>
                                    <p className="text-muted small mb-0">
                                        Administra términos, condiciones y políticas de cancelación con orden y vista previa en vivo.
                                    </p>
                                </div>
                                <div className="cfg-overview-link">
                                    Configurar <i className="bi bi-chevron-right ms-1" />
                                </div>
                            </button>
                        </div>

                        <div className="col-12 col-sm-6 col-lg-4">
                            <button
                                type="button"
                                className="cfg-overview-card"
                                onClick={() => handleSelectTab('event-types')}
                            >
                                <div>
                                    <div className="cfg-overview-icon icon-success">
                                        <i className="bi bi-tags-fill" />
                                    </div>
                                    <h5 className="fw-bold mb-1">Tipos de Evento</h5>
                                    <p className="text-muted small mb-0">
                                        Catálogo de tipos de evento disponibles al crear o editar cotizaciones.
                                    </p>
                                </div>
                                <div className="cfg-overview-link">
                                    Gestionar <i className="bi bi-chevron-right ms-1" />
                                </div>
                            </button>
                        </div>

                        <div className="col-12 col-sm-6 col-lg-4">
                            <button
                                type="button"
                                className="cfg-overview-card"
                                onClick={() => navigate('/events/clients')}
                            >
                                <div>
                                    <div className="cfg-overview-icon icon-info">
                                        <i className="bi bi-people-fill" />
                                    </div>
                                    <h5 className="fw-bold mb-1">Clientes y Eventos</h5>
                                    <p className="text-muted small mb-0">
                                        Consulta el directorio de clientes, empresas y su historial de eventos.
                                    </p>
                                </div>
                                <div className="cfg-overview-link">
                                    Ir al módulo <i className="bi bi-arrow-right ms-1" />
                                </div>
                            </button>
                        </div>

                        <div className="col-12 col-sm-6 col-lg-4">
                            <button
                                type="button"
                                className="cfg-overview-card"
                                onClick={() => navigate('/users')}
                            >
                                <div>
                                    <div className="cfg-overview-icon icon-purple">
                                        <i className="bi bi-person-badge-fill" />
                                    </div>
                                    <h5 className="fw-bold mb-1">Personal y Permisos</h5>
                                    <p className="text-muted small mb-0">
                                        Administra cuentas de usuario, roles, áreas y permisos del sistema.
                                    </p>
                                </div>
                                <div className="cfg-overview-link">
                                    Ir al módulo <i className="bi bi-arrow-right ms-1" />
                                </div>
                            </button>
                        </div>

                        <div className="col-12 col-sm-6 col-lg-4">
                            <button
                                type="button"
                                className="cfg-overview-card"
                                onClick={() => navigate('/products')}
                            >
                                <div>
                                    <div className="cfg-overview-icon icon-warning">
                                        <i className="bi bi-box-seam-fill" />
                                    </div>
                                    <h5 className="fw-bold mb-1">Catálogo de Productos</h5>
                                    <p className="text-muted small mb-0">
                                        Gestiona mobiliario, mantelería, precios de renta y categorías.
                                    </p>
                                </div>
                                <div className="cfg-overview-link">
                                    Ir al módulo <i className="bi bi-arrow-right ms-1" />
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Tab: Días Feriados */}
            {activeTab === 'holidays' && <HolidaysManager onDataChanged={loadSummary} />}

            {/* Tab: Políticas */}
            {activeTab === 'policies' && <PoliciesManager onDataChanged={loadSummary} />}

            {/* Tab: Tipos de Evento */}
            {activeTab === 'event-types' && <EventTypesManager onDataChanged={loadSummary} />}
        </div>
    );
}
