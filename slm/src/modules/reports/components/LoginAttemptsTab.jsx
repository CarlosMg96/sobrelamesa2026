import React, { useCallback, useEffect, useState } from 'react';
import {
    formatDateTimeES,
    formatNumber,
    getLoginAttemptsService,
} from '../services/reports.service';

export default function LoginAttemptsTab({
    startDate,
    endDate,
    refreshKey,
    onDataLoaded,
    onError,
}) {
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchInput, setSearchInput] = useState('');
    const [appliedSearch, setAppliedSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const [tableAvailable, setTableAvailable] = useState(true);
    const [items, setItems] = useState([]);
    const [summary, setSummary] = useState({
        total: 0,
        success: 0,
        failed: 0,
        unique_ips: 0,
        unique_emails: 0,
    });

    const fetchAttempts = useCallback(async () => {
        setLoading(true);
        try {
            const res = await getLoginAttemptsService({
                startDate,
                endDate,
                status: statusFilter,
                search: appliedSearch || undefined,
                limit: 200,
            });
            const payload = res?.data || {};
            const list = payload.items || [];
            setTableAvailable(payload.tableAvailable !== false);
            setItems(list);
            setSummary(
                payload.summary || {
                    total: 0,
                    success: 0,
                    failed: 0,
                    unique_ips: 0,
                    unique_emails: 0,
                }
            );
            onDataLoaded?.(list);
        } catch (err) {
            onError?.('Error al cargar intentos de acceso');
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, statusFilter, appliedSearch, onDataLoaded, onError]);

    useEffect(() => {
        fetchAttempts();
    }, [fetchAttempts, refreshKey]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setAppliedSearch(searchInput.trim());
    };

    return (
        <div className="slm-table-card">
            <div className="rep-subtoolbar">
                <div className="rep-subtoolbar-group">
                    <div className="rep-segmented" role="group" aria-label="Estatus de acceso">
                        <button
                            type="button"
                            className={statusFilter === 'all' ? 'active' : ''}
                            onClick={() => setStatusFilter('all')}
                        >
                            Todos ({formatNumber(summary.total)})
                        </button>
                        <button
                            type="button"
                            className={statusFilter === 'success' ? 'active' : ''}
                            onClick={() => setStatusFilter('success')}
                        >
                            Exitosos ({formatNumber(summary.success)})
                        </button>
                        <button
                            type="button"
                            className={statusFilter === 'failed' ? 'active' : ''}
                            onClick={() => setStatusFilter('failed')}
                        >
                            Fallidos ({formatNumber(summary.failed)})
                        </button>
                    </div>
                    <span className="rep-badge rep-badge-neutral">
                        <i className="bi bi-hdd-network"></i>
                        {formatNumber(summary.unique_ips)} IPs únicas
                    </span>
                </div>

                <form className="rep-subtoolbar-group" onSubmit={handleSearchSubmit}>
                    <input
                        type="text"
                        className="rep-search-input"
                        placeholder="Buscar correo, usuario o IP..."
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                    />
                    <button type="submit" className="btn btn-sm btn-primary rounded-pill px-3">
                        <i className="bi bi-search"></i>
                    </button>
                    {appliedSearch && (
                        <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary rounded-pill"
                            onClick={() => {
                                setSearchInput('');
                                setAppliedSearch('');
                            }}
                        >
                            Limpiar
                        </button>
                    )}
                </form>
            </div>

            {!tableAvailable ? (
                <div className="rep-empty-state">
                    <i className="bi bi-shield-exclamation text-warning"></i>
                    La tabla <code>login_attempts</code> no está disponible en la base de datos
                    actual.
                </div>
            ) : (
                <div className="table-responsive">
                    <table className="table table-custom mb-0">
                        <thead>
                            <tr>
                                <th>Fecha / Hora</th>
                                <th>Usuario / Correo</th>
                                <th>Dirección IP</th>
                                <th>Resultado</th>
                                <th>Navegador / Agente</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="5" className="rep-empty-state">
                                        <div className="spinner-border spinner-border-sm text-primary me-2" />
                                        Cargando historial de accesos...
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="rep-empty-state">
                                        <i className="bi bi-shield-check"></i>
                                        No hay intentos de inicio de sesión registrados en este
                                        periodo.
                                    </td>
                                </tr>
                            ) : (
                                items.map((row) => (
                                    <tr key={row.id}>
                                        <td className="text-nowrap">
                                            {formatDateTimeES(row.created_at)}
                                        </td>
                                        <td>
                                            <div className="fw-semibold">
                                                {row.usuario_nombre || row.email || 'Desconocido'}
                                            </div>
                                            {row.usuario_nombre && row.email && (
                                                <div className="rep-muted-sub">{row.email}</div>
                                            )}
                                        </td>
                                        <td>
                                            <code>{row.ip_address || '-'}</code>
                                        </td>
                                        <td>
                                            {row.status === 'success' ? (
                                                <span className="rep-badge rep-badge-success">
                                                    <i className="bi bi-check-circle-fill"></i>
                                                    Exitoso
                                                </span>
                                            ) : (
                                                <span className="rep-badge rep-badge-danger">
                                                    <i className="bi bi-x-circle-fill"></i>
                                                    Fallido
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <div
                                                className="rep-ua-cell"
                                                title={row.user_agent || ''}
                                            >
                                                {row.user_agent || '-'}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
