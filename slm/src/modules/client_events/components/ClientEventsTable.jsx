import React, { useMemo, useState, useEffect } from 'react';

const STATUS_OPTIONS = [
  { value: '', label: 'Todos los estatus' },
  { value: '1', label: 'Cotizado' },
  { value: '2', label: 'Autorizado' },
  { value: '3', label: 'Confirmado' },
  { value: '5', label: 'Firmado' },
  { value: '6', label: 'Finalizado' },
  { value: '0', label: 'Cancelado' },
];

const SORT_OPTIONS = [
  { value: 'id_desc', label: 'Folio (más reciente)' },
  { value: 'id_asc', label: 'Folio (más antiguo)' },
  { value: 'fecha_desc', label: 'Fecha evento (reciente)' },
  { value: 'fecha_asc', label: 'Fecha evento (antigua)' },
  { value: 'total_desc', label: 'Mayor total' },
  { value: 'perdidas_desc', label: 'Mayores pérdidas' },
];

const formatCurrency = (val) =>
  `$${Number(val || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDateDMY = (dateStr) => {
  if (!dateStr || dateStr === '0000-00-00') return '—';
  const only = String(dateStr).split(' ')[0];
  const parts = only.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return only;
};

const statusBadgeClass = (label) => (label || 'otro').toLowerCase();

export default function ClientEventsTable({
  events,
  loading,
  selection,
  canEditQuote,
  filters,
  onFiltersChange,
  onResetFilters,
  onViewEvent,
  onEditEvent,
  onOpenPdf,
  onExportCsv,
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    setPage(1);
  }, [events.length, filters.status, filters.dateFrom, filters.dateTo, filters.search, filters.sort, pageSize]);

  const totals = useMemo(() => {
    return events.reduce(
      (acc, e) => {
        acc.subtotal_sin_iva += Number(e.subtotal_sin_iva || 0);
        acc.iva += Number(e.iva || 0);
        acc.total_con_iva += Number(e.total_con_iva || 0);
        acc.descuento_monto += Number(e.descuento_monto || 0);
        acc.total_cotizacion += Number(e.total_cotizacion || 0);
        acc.perdidas += Number(e.perdidas || 0);
        return acc;
      },
      {
        subtotal_sin_iva: 0,
        iva: 0,
        total_con_iva: 0,
        descuento_monto: 0,
        total_cotizacion: 0,
        perdidas: 0,
      }
    );
  }, [events]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(events.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedEvents = useMemo(() => {
    if (pageSize === 0) return events;
    const start = (safePage - 1) * pageSize;
    return events.slice(start, start + pageSize);
  }, [events, safePage, pageSize]);

  const hasActiveFilters = Boolean(
    filters.status || filters.dateFrom || filters.dateTo || filters.search
  );

  return (
    <>
      {/* Barra de filtros y exportación */}
      <div className="filter-section mb-3">
        <div className="row g-2 align-items-center">
          <div className="col-12 col-md-4 col-lg-3">
            <div className="slm-search-pill-container">
              <i className="bi bi-funnel slm-search-pill-icon" />
              <input
                type="text"
                className="slm-search-pill-input"
                placeholder="Filtrar folio, tipo o cliente..."
                value={filters.search}
                onChange={(e) => onFiltersChange({ search: e.target.value })}
              />
              {filters.search && (
                <button
                  type="button"
                  className="slm-search-pill-clear-btn"
                  onClick={() => onFiltersChange({ search: '' })}
                  title="Limpiar"
                >
                  <i className="bi bi-x" />
                </button>
              )}
            </div>
          </div>

          <div className="col-6 col-md-3 col-lg-2">
            <select
              className="form-select slm-pill-select"
              value={filters.status}
              onChange={(e) => onFiltersChange({ status: e.target.value })}
              aria-label="Filtrar por estatus"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-2 col-lg-2">
            <input
              type="date"
              className="form-control ce-date-input"
              value={filters.dateFrom}
              onChange={(e) => onFiltersChange({ dateFrom: e.target.value })}
              title="Fecha evento desde"
              aria-label="Fecha evento desde"
            />
          </div>

          <div className="col-6 col-md-2 col-lg-2">
            <input
              type="date"
              className="form-control ce-date-input"
              value={filters.dateTo}
              onChange={(e) => onFiltersChange({ dateTo: e.target.value })}
              title="Fecha evento hasta"
              aria-label="Fecha evento hasta"
            />
          </div>

          <div className="col-6 col-md-3 col-lg-2">
            <select
              className="form-select slm-pill-select"
              value={filters.sort}
              onChange={(e) => onFiltersChange({ sort: e.target.value })}
              aria-label="Ordenar por"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12 col-lg-1 d-flex justify-content-lg-end gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary btn-rounded"
                onClick={onResetFilters}
                title="Limpiar filtros"
              >
                <i className="bi bi-x-circle" />
              </button>
            )}
          </div>
        </div>

        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3 pt-2 border-top" style={{ borderColor: 'var(--slm-input-border)' }}>
          <div className="small" style={{ color: 'var(--slm-text-subtitle)' }}>
            {loading ? (
              <span>Cargando eventos...</span>
            ) : (
              <span>
                Mostrando <strong>{events.length}</strong> evento(s)
                {hasActiveFilters ? ' (filtrados)' : ''}
              </span>
            )}
          </div>

          <button
            type="button"
            className="btn btn-success btn-sm btn-rounded px-3"
            onClick={onExportCsv}
            disabled={loading || events.length === 0}
          >
            <i className="bi bi-file-earmark-excel me-1" /> Descargar Excel
          </button>
        </div>
      </div>

      {/* Tabla principal */}
      {loading ? (
        <div className="ce-empty-state">
          <div className="spinner-border text-primary mb-2" role="status" />
          <div>Cargando cotizaciones...</div>
        </div>
      ) : events.length === 0 ? (
        <div className="ce-empty-state">
          <i className="bi bi-inbox fs-1 d-block mb-2 opacity-50" />
          <div className="fw-semibold mb-1" style={{ color: 'var(--slm-text-title)' }}>
            {hasActiveFilters
              ? 'No hay eventos que coincidan con los filtros seleccionados.'
              : selection?.tipo === 'empresa'
              ? 'Esta empresa no tiene eventos registrados.'
              : 'Este cliente no tiene eventos registrados.'}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-sm btn-outline-primary btn-rounded mt-2"
              onClick={onResetFilters}
            >
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="slm-table-card">
          <div className="table-responsive">
            <table className="table table-hover table-custom ce-table">
              <thead>
                <tr>
                  <th>No. cotización</th>
                  <th>Fecha evento</th>
                  <th>Cliente</th>
                  <th>Empresa</th>
                  <th>Tipo</th>
                  <th>Estatus</th>
                  <th className="num">Subtotal</th>
                  <th className="num">IVA (16%)</th>
                  <th className="num">Total c/IVA</th>
                  <th className="num">Descuento</th>
                  <th className="num">Total cotización</th>
                  <th className="num">Pérdidas</th>
                  <th className="text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginatedEvents.map((e) => {
                  const perd = Number(e.perdidas || 0);
                  const desc = Number(e.descuento_monto || 0);
                  return (
                    <tr key={e.id}>
                      <td>
                        <button
                          type="button"
                          className="ce-folio-btn"
                          title="Ver detalle del evento"
                          onClick={() => onViewEvent(e)}
                        >
                          #{e.no_cotizacion} <i className="bi bi-eye small" />
                        </button>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDateDMY(e.fecha_evento)}</td>
                      <td>{e.full_name || '—'}</td>
                      <td>{e.empresa || '—'}</td>
                      <td>{e.tipo_evento || '—'}</td>
                      <td>
                        <span className={`ce-status-badge ${statusBadgeClass(e.estatus_label)}`}>
                          {e.estatus_label}
                        </span>
                      </td>
                      <td className="num">{formatCurrency(e.subtotal_sin_iva)}</td>
                      <td className="num">{formatCurrency(e.iva)}</td>
                      <td className="num">{formatCurrency(e.total_con_iva)}</td>
                      <td className="num">{desc > 0 ? formatCurrency(desc) : '—'}</td>
                      <td className="num fw-semibold">{formatCurrency(e.total_cotizacion)}</td>
                      <td className={`num ${perd > 0 ? 'ce-loss-danger' : ''}`}>
                        {perd > 0 ? formatCurrency(perd) : '—'}
                      </td>
                      <td className="text-center" style={{ whiteSpace: 'nowrap' }}>
                        <div className="d-inline-flex align-items-center gap-1">
                          <button
                            type="button"
                            className="ce-action-btn"
                            title="Ver detalle"
                            onClick={() => onViewEvent(e)}
                          >
                            <i className="bi bi-eye" />
                          </button>
                          {canEditQuote && (
                            <button
                              type="button"
                              className="ce-action-btn"
                              title="Editar cotización"
                              onClick={() => onEditEvent(e.id)}
                            >
                              <i className="bi bi-pencil-square" />
                            </button>
                          )}
                          <button
                            type="button"
                            className="ce-action-btn"
                            title="Ver PDF de cotización"
                            onClick={() => onOpenPdf(e.id)}
                          >
                            <i className="bi bi-file-earmark-pdf" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={6} className="text-end">
                    Totales ({events.length} evento{events.length === 1 ? '' : 's'})
                  </td>
                  <td className="num">{formatCurrency(totals.subtotal_sin_iva)}</td>
                  <td className="num">{formatCurrency(totals.iva)}</td>
                  <td className="num">{formatCurrency(totals.total_con_iva)}</td>
                  <td className="num">{formatCurrency(totals.descuento_monto)}</td>
                  <td className="num">{formatCurrency(totals.total_cotizacion)}</td>
                  <td className={`num ${totals.perdidas > 0 ? 'ce-loss-danger' : ''}`}>
                    {formatCurrency(totals.perdidas)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Paginación */}
          {events.length > 25 && (
            <div className="slm-pagination-row d-flex justify-content-between align-items-center flex-wrap gap-2 px-3 py-2">
              <div className="d-flex align-items-center gap-2 small" style={{ color: 'var(--slm-text-subtitle)' }}>
                <span>Mostrar:</span>
                <select
                  className="form-select form-select-sm slm-pill-select"
                  style={{ width: 'auto' }}
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value={0}>Todos</option>
                </select>
              </div>

              {pageSize > 0 && totalPages > 1 && (
                <div className="d-flex align-items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary btn-rounded"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <i className="bi bi-chevron-left" />
                  </button>
                  <span className="small" style={{ color: 'var(--slm-text-subtitle)' }}>
                    Página <strong>{safePage}</strong> de <strong>{totalPages}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary btn-rounded"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <i className="bi bi-chevron-right" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
