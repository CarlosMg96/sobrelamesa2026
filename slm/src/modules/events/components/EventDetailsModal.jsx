import React, { useEffect, useState, useMemo } from 'react';
import { getEventDetailService } from '../services/events.service';
import { openEventPdfById } from '../utils/quotePdfTemplate';
import { showToast } from '../../../shared/utils/alerts';
import '../styles/eventModals.css';

const formatCurrency = (val) =>
  `$ ${Number(val || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDateES = (dateStr) => {
  if (!dateStr || dateStr === '0000-00-00') return 'Sin fecha';
  try {
    const parts = String(dateStr).split(' ')[0].split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      return d.toLocaleDateString('es-MX', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
};

export default function EventDetailsModal({ event, userRole, onClose, onEdit }) {
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [showSinIva, setShowSinIva] = useState(false);

  useEffect(() => {
    if (!event?.id) return;
    let active = true;
    setLoading(true);
    getEventDetailService(event.id)
      .then((res) => {
        if (active && res?.data) {
          setDetail(res.data);
        }
      })
      .catch(() => {
        if (active) showToast('Error al cargar los detalles de la cotización', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [event?.id]);

  const evt = detail?.event || event;
  const products = useMemo(() => detail?.products || [], [detail?.products]);
  const contents = useMemo(() => detail?.contents || [], [detail?.contents]);

  const unifiedRows = useMemo(() => {
    const rows = [
      ...products.map((p) => ({ ...p, _rowKind: 'product' })),
      ...contents.map((c) => ({ ...c, _rowKind: 'content' })),
    ];
    rows.sort((a, b) => (Number(a.row_position) || 0) - (Number(b.row_position) || 0));
    return rows;
  }, [products, contents]);

  const logisticsUrl = useMemo(() => {
    const tracking = evt?.url_seguimiento || '';
    if (!tracking) return '';
    try {
      const parsed = new URL(tracking);
      const token = parsed.pathname.split('/').filter(Boolean).pop();
      return token ? `https://sobre-la-mesa.com/orden_logistica/${token}` : '';
    } catch {
      const token = tracking.split('/').filter(Boolean).pop();
      return token ? `https://sobre-la-mesa.com/orden_logistica/${token}` : '';
    }
  }, [evt?.url_seguimiento]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let subtotalSinDesc = 0;
    let costoServicios = 0;

    products.forEach((p) => {
      const qty = Number(p.cantidad) || 0;
      const price = Number(p.precio_producto) || 0;
      const days = Number(p.dias) || 1;
      const disc = Number(p.descuento) || 0;
      const cat = String(p.categoria || '').toUpperCase();
      const gross = qty * price * days;
      const net = disc > 0 ? gross - gross * (disc / 100) : gross;

      if (cat === 'SERVICIOS') {
        const srvGross = qty * price;
        costoServicios += disc > 0 ? srvGross - srvGross * (disc / 100) : srvGross;
      }

      subtotal += net;
      subtotalSinDesc += gross;
    });

    const discountPct = Number(evt?.descuento) || 0;
    const discountAmount = discountPct > 0 ? subtotal * (discountPct / 100) : 0;
    const hasDeposit = Number(evt?.deposito) === 1;
    const depositAmount = hasDeposit
      ? Math.max(0, subtotalSinDesc - costoServicios) * 0.35
      : 0;

    const baseConIva = subtotal - discountAmount;
    const subtotalSinIva = baseConIva / 1.16;
    const ivaAmount = baseConIva - subtotalSinIva;
    const totalConIva = baseConIva + depositAmount;
    const totalSinIva = subtotalSinIva + depositAmount;

    return {
      subtotal,
      subtotalSinIva,
      discountPct,
      discountAmount,
      hasDeposit,
      depositAmount,
      ivaAmount,
      totalConIva,
      totalSinIva,
    };
  }, [products, evt?.descuento, evt?.deposito]);

  const handleCopy = async (text, label) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copiada al portapapeles`, 'success');
    } catch {
      showToast('No se pudo copiar al portapapeles', 'warning');
    }
  };

  if (!event) return null;

  const isStaff = Number(userRole) === 5;
  const estatusNum = Number(evt?.estatus);
  const canShowRemision = estatusNum === 2 || estatusNum === 3 || estatusNum === 6;

  return (
    <div
      className="modal fade show d-block slm-event-modal-backdrop"
      tabIndex="-1"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
        <div className="modal-content shadow-lg slm-event-modal-content">
          <div className="modal-header slm-event-modal-header">
            <div>
              <h5 className="modal-title fw-bold mb-0">
                <i className="bi bi-file-earmark-text text-primary me-2"></i>
                Detalles No. de Evento: CO-00{evt.id}
              </h5>
              <small className="text-muted">
                Fecha de Cotización: {formatDateES(evt.fecha_cotizacion)}
              </small>
            </div>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>

          <div className="modal-body p-4">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status"></div>
                <div className="text-muted small mt-2">Cargando detalles de la cotización...</div>
              </div>
            ) : (
              <>
                {/* URLs de seguimiento */}
                <div className="row g-3 mb-4">
                  {!isStaff && (
                    <div className="col-md-6">
                      <label className="form-label small fw-bold text-muted mb-1">
                        URL de Cotización
                      </label>
                      <div className="input-group input-group-sm">
                        <input
                          type="text"
                          className="form-control"
                          readOnly
                          value={evt.url_seguimiento || 'Sin URL generada'}
                        />
                        {evt.url_seguimiento && (
                          <>
                            <button
                              type="button"
                              className="btn btn-outline-primary"
                              title="Copiar URL"
                              onClick={() => handleCopy(evt.url_seguimiento, 'URL de cotización')}
                            >
                              <i className="bi bi-clipboard"></i>
                            </button>
                            <a
                              href={evt.url_seguimiento}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-outline-secondary"
                              title="Abrir enlace"
                            >
                              <i className="bi bi-box-arrow-up-right"></i>
                            </a>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  <div className={isStaff ? 'col-12' : 'col-md-6'}>
                    <label className="form-label small fw-bold text-muted mb-1">
                      URL de Orden de Logística
                    </label>
                    <div className="input-group input-group-sm">
                      <input
                        type="text"
                        className="form-control"
                        readOnly
                        value={logisticsUrl || 'Sin URL generada'}
                      />
                      {logisticsUrl && (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline-primary"
                            title="Copiar URL logística"
                            onClick={() => handleCopy(logisticsUrl, 'URL de logística')}
                          >
                            <i className="bi bi-clipboard"></i>
                          </button>
                          <a
                            href={logisticsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-outline-secondary"
                            title="Abrir enlace"
                          >
                            <i className="bi bi-box-arrow-up-right"></i>
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Datos de Cliente y Fechas */}
                <div className="row g-3 mb-4">
                  <div className="col-md-6">
                    <div className="slm-event-subcard h-100">
                      <h6 className="fw-bold text-primary mb-2">
                        <i className="bi bi-person-badge me-2"></i>Cliente y Domicilios
                      </h6>
                      <div className="small">
                        <div className="fw-bold text-uppercase">{evt.empresa || evt.cliente || 'N/A'}</div>
                        <div className="mb-2">{evt.cliente || 'N/A'}</div>
                        <hr className="my-2 opacity-25" />
                        <div className="mb-1">
                          <strong>Dirección Entrega:</strong> {evt.domicilio_entrega || 'N/A'}
                        </div>
                        <div className="mb-1">
                          <strong>Dirección Recolección:</strong>{' '}
                          {evt.domicilio_recoleccion || evt.domicilio_entrega || 'N/A'}
                        </div>
                        <div className="mb-1">
                          <strong>Teléfono:</strong> {evt.num_tel || '-'}
                        </div>
                        <div>
                          <strong>Email:</strong> {evt.email || '-'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="col-md-6">
                    <div className="slm-event-subcard h-100">
                      <h6 className="fw-bold text-primary mb-2">
                        <i className="bi bi-calendar-event me-2"></i>Logística y Datos Generales
                      </h6>
                      <div className="small">
                        <div className="mb-1">
                          <strong>Table Solver:</strong> {evt.agente || 'Desconocido'}
                        </div>
                        <div className="mb-1">
                          <strong>Tipo de Evento:</strong> {evt.tipo_evento_nombre || '-'} |{' '}
                          <strong>Personas:</strong> {evt.no_personas || 0}
                        </div>
                        <hr className="my-2 opacity-25" />
                        <div className="mb-1">
                          <strong>Fecha del Evento:</strong>{' '}
                          <span className="text-capitalize">{formatDateES(evt.fecha_evento)}</span>{' '}
                          {evt.hora_evento ? `(${String(evt.hora_evento).slice(0, 5)})` : ''}
                        </div>
                        <div className="mb-1">
                          <strong>Entrega:</strong>{' '}
                          <span className="text-capitalize">{formatDateES(evt.fecha_entrega)}</span>{' '}
                          {evt.hora_entrega ? `(${String(evt.hora_entrega).slice(0, 5)})` : ''}
                        </div>
                        <div>
                          <strong>Recolección:</strong>{' '}
                          <span className="text-capitalize">{formatDateES(evt.fecha_recoleccion)}</span>{' '}
                          {evt.hora_recoleccion ? `(${String(evt.hora_recoleccion).slice(0, 5)})` : ''}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tabla de Productos */}
                <div className="table-responsive mb-4">
                  <table className="table table-striped slm-event-modal-table mb-0">
                    <thead>
                      <tr>
                        <th>Clave</th>
                        <th>Descripción</th>
                        <th className="text-center">Cantidad</th>
                        <th className="text-end">Precio</th>
                        <th className="text-center">Días</th>
                        <th className="text-center">Desc.</th>
                        <th className="text-end">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {unifiedRows.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="text-center text-muted py-4">
                            Esta cotización no tiene productos registrados.
                          </td>
                        </tr>
                      ) : (
                        unifiedRows.map((row, idx) => {
                          if (row._rowKind === 'content') {
                            const isSection = Number(row.type) === 3;
                            return (
                              <tr key={`c-${row.id || idx}`}>
                                <td
                                  colSpan="7"
                                  className={
                                    isSection
                                      ? 'fw-bold text-primary text-uppercase py-2'
                                      : 'fst-italic text-muted py-2'
                                  }
                                >
                                  {isSection ? (
                                    <i className="bi bi-bookmark-fill me-2"></i>
                                  ) : (
                                    <i className="bi bi-sticky me-2"></i>
                                  )}
                                  {row.content_seccion}
                                </td>
                              </tr>
                            );
                          }

                          const qty = Number(row.cantidad) || 0;
                          const unitPrice = Number(row.precio_producto) || 0;
                          const displayPrice = showSinIva ? unitPrice / 1.16 : unitPrice;
                          const days = Number(row.dias) || 1;
                          const disc = Number(row.descuento) || 0;
                          const lineGross = qty * displayPrice * days;
                          const lineTotal = disc > 0 ? lineGross - lineGross * (disc / 100) : lineGross;

                          return (
                            <tr key={`p-${row.id || idx}`}>
                              <td className="text-muted">{row.clave || '-'}</td>
                              <td>
                                <div className="fw-semibold">{row.producto || '-'}</div>
                                {row.medidas && (
                                  <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                                    {row.medidas}
                                  </div>
                                )}
                              </td>
                              <td className="text-center fw-semibold">{qty}</td>
                              <td className="text-end">{formatCurrency(displayPrice)}</td>
                              <td className="text-center">{days}</td>
                              <td className="text-center">{disc > 0 ? `${disc}%` : '-'}</td>
                              <td className="text-end fw-semibold">{formatCurrency(lineTotal)}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Totales */}
                {!isStaff && (
                  <div className="row justify-content-end">
                    <div className="col-md-6">
                      <div className="slm-event-subcard">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <h6 className="fw-bold mb-0">Totales</h6>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary rounded-pill px-3"
                            onClick={() => setShowSinIva((prev) => !prev)}
                          >
                            <i className="bi bi-arrow-left-right me-1"></i>
                            {showSinIva ? 'Ver con IVA' : 'Ver sin IVA'}
                          </button>
                        </div>

                        <table className="table table-borderless table-sm slm-event-modal-table mb-0">
                          <tbody>
                            <tr>
                              <td className="text-muted">Subtotal:</td>
                              <td className="text-end fw-semibold">
                                {formatCurrency(showSinIva ? totals.subtotalSinIva : totals.subtotal)}
                              </td>
                            </tr>
                            {totals.discountPct > 0 && (
                              <tr>
                                <td className="text-muted">Descuento ({totals.discountPct}%):</td>
                                <td className="text-end text-danger fw-semibold">
                                  - {formatCurrency(totals.discountAmount)}
                                </td>
                              </tr>
                            )}
                            {!showSinIva && (
                              <tr>
                                <td className="text-muted">IVA (incluido 16%):</td>
                                <td className="text-end">{formatCurrency(totals.ivaAmount)}</td>
                              </tr>
                            )}
                            <tr>
                              <td className="text-muted">Depósito en Garantía (35%):</td>
                              <td className="text-end fw-semibold">
                                {totals.hasDeposit ? formatCurrency(totals.depositAmount) : 'Sin depósito'}
                              </td>
                            </tr>
                            <tr className="border-top">
                              <td className="fw-bold pt-2 fs-6">Total:</td>
                              <td className="text-end fw-bold pt-2 fs-6 text-primary">
                                {formatCurrency(showSinIva ? totals.totalSinIva : totals.totalConIva)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="modal-footer slm-event-modal-footer d-flex justify-content-between flex-wrap gap-2">
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-outline-primary btn-sm rounded-pill px-3"
                onClick={() => openEventPdfById(evt.id, 'con-iva')}
              >
                <i className="bi bi-file-earmark-pdf me-1"></i> PDF Con IVA
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                onClick={() => openEventPdfById(evt.id, 'sin-iva')}
              >
                <i className="bi bi-file-earmark-pdf me-1"></i> PDF Sin IVA
              </button>
              <button
                type="button"
                className="btn btn-outline-info btn-sm rounded-pill px-3"
                onClick={() => openEventPdfById(evt.id, 'logistica')}
              >
                <i className="bi bi-truck me-1"></i> Orden Logística
              </button>
              {canShowRemision && (
                <button
                  type="button"
                  className="btn btn-outline-success btn-sm rounded-pill px-3"
                  onClick={() => openEventPdfById(evt.id, 'remision')}
                >
                  <i className="bi bi-receipt me-1"></i> Remisión
                </button>
              )}
            </div>

            <div className="d-flex gap-2">
              {!isStaff && onEdit && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm rounded-pill px-4"
                  onClick={() => {
                    onClose();
                    onEdit(evt.id);
                  }}
                >
                  <i className="bi bi-pencil me-1"></i> Editar
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm rounded-pill px-4"
                onClick={onClose}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
