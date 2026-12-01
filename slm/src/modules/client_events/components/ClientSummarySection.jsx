import React from 'react';

const formatCurrency = (val) =>
  `$${Number(val || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function ClientSummarySection({ selection, entityInfo, summary, onClear }) {
  if (!selection) return null;

  const isCompany = selection.tipo === 'empresa';
  const displayName = entityInfo?.nombre || selection.label || '';
  const companyName = !isCompany ? (entityInfo?.empresa || selection.empresa || null) : null;
  const email = entityInfo?.email || selection.email || null;
  const phone = entityInfo?.num_tel || selection.num_tel || null;
  const rfc = entityInfo?.rfc || selection.rfc || null;

  const totalEventos = Number(summary?.total_eventos || 0);
  const subtotalSinIva = Number(summary?.subtotal_sin_iva || 0);
  const ivaTotal = Number(summary?.iva || 0);
  const totalCotizacion = Number(summary?.total_cotizacion || 0);
  const descuentoTotal = Number(summary?.descuento_monto || 0);
  const perdidasTotal = Number(summary?.perdidas || 0);
  const eventosConPerdidas = Number(summary?.eventos_con_perdidas || 0);

  return (
    <div className="mb-4">
      {/* Tarjeta de Cliente / Empresa seleccionada */}
      <div className="ce-entity-card mb-3">
        <div className="d-flex align-items-center gap-3">
          <div className={`ce-entity-avatar ${isCompany ? 'empresa' : 'cliente'}`}>
            <i className={`bi ${isCompany ? 'bi-building' : 'bi-person-check-fill'}`} />
          </div>
          <div>
            <div className="d-flex align-items-center flex-wrap gap-2">
              <h5 className="mb-0 fw-bold" style={{ color: 'var(--slm-text-title)' }}>
                {isCompany ? `Empresa: ${displayName}` : displayName}
              </h5>
              <span className={`ce-type-pill ${isCompany ? 'empresa' : 'cliente'}`}>
                {isCompany ? 'Empresa' : 'Cliente'}
              </span>
            </div>
            <div className="ce-entity-meta-list">
              {companyName && (
                <span>
                  <i className="bi bi-building" /> {companyName}
                </span>
              )}
              {rfc && (
                <span>
                  <i className="bi bi-card-text" /> RFC: {rfc}
                </span>
              )}
              {email && (
                <span>
                  <i className="bi bi-envelope" /> {email}
                </span>
              )}
              {phone && (
                <span>
                  <i className="bi bi-telephone" /> {phone}
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-outline-primary btn-rounded px-3"
          onClick={onClear}
        >
          <i className="bi bi-arrow-repeat me-1" /> Cambiar
        </button>
      </div>

      {/* KPIs resumen */}
      <div className="row g-3">
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="ce-kpi-card">
            <div className="ce-kpi-label">
              <span>Total de eventos</span>
              <i className="bi bi-calendar-event text-primary" />
            </div>
            <div className="ce-kpi-value">{totalEventos}</div>
            <div className="ce-kpi-sub">
              {totalEventos === 1 ? 'Cotización registrada' : 'Cotizaciones registradas'}
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="ce-kpi-card">
            <div className="ce-kpi-label">
              <span>Subtotal (sin IVA)</span>
              <i className="bi bi-receipt text-info" />
            </div>
            <div className="ce-kpi-value">{formatCurrency(subtotalSinIva)}</div>
            <div className="ce-kpi-sub">IVA (16%): {formatCurrency(ivaTotal)}</div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="ce-kpi-card">
            <div className="ce-kpi-label">
              <span>Total cotizado</span>
              <i className="bi bi-cash-stack text-success" />
            </div>
            <div className="ce-kpi-value">{formatCurrency(totalCotizacion)}</div>
            <div className="ce-kpi-sub">
              {descuentoTotal > 0
                ? `Descuentos: -${formatCurrency(descuentoTotal)}`
                : 'Con IVA incluido'}
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="ce-kpi-card">
            <div className="ce-kpi-label">
              <span>Pérdidas</span>
              <i
                className={`bi bi-exclamation-triangle ${
                  perdidasTotal > 0 ? 'text-danger' : 'text-secondary'
                }`}
              />
            </div>
            <div className={`ce-kpi-value ${perdidasTotal > 0 ? 'ce-loss-danger' : ''}`}>
              {formatCurrency(perdidasTotal)}
            </div>
            <div className="ce-kpi-sub">
              {eventosConPerdidas > 0
                ? `${eventosConPerdidas} evento(s) con nota de pérdida`
                : 'Sin pérdidas registradas'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
