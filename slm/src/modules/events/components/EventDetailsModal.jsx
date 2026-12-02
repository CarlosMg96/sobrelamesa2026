import React, { useEffect, useState, useMemo } from 'react';
import { getEventDetailService } from '../services/events.service';
import { openEventPdfById } from '../utils/quotePdfTemplate';
import { showToast } from '../../../shared/utils/alerts';
import '../styles/eventModals.css';

const formatCurrency = (val) =>
  `$${Number(val || 0).toLocaleString('en-US', {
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

const formatTimeES = (timeStr) => {
  if (!timeStr) return '';
  const clean = String(timeStr).trim().slice(0, 5);
  const [hStr, mStr] = clean.split(':');
  const h = Number(hStr);
  if (isNaN(h)) return clean;
  const suffix = h >= 12 ? 'p. m.' : 'a. m.';
  return `a las ${String(h).padStart(2, '0')}:${mStr || '00'} ${suffix}`;
};

export default function EventDetailsModal({ event, userRole, onClose }) {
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

  const { quoteUrl, logisticsUrl } = useMemo(() => {
    const tracking = evt?.url_seguimiento || '';
    const fallbackToken = evt?.id ? btoa(String(evt.id)) : '';
    let token = fallbackToken;
    if (tracking) {
      try {
        const parsed = new URL(tracking);
        token = parsed.pathname.split('/').filter(Boolean).pop() || fallbackToken;
      } catch {
        token = tracking.split('/').filter(Boolean).pop() || fallbackToken;
      }
    }
    const baseQuote = tracking || (token ? `${window.location.origin}/cotizacion/${token}` : '');
    const baseLogistics = token
      ? (tracking.includes('/cotizacion/')
          ? tracking.replace('/cotizacion/', '/orden_logistica/')
          : `${window.location.origin}/orden_logistica/${token}`)
      : '';
    return { quoteUrl: baseQuote, logisticsUrl: baseLogistics };
  }, [evt?.id, evt?.url_seguimiento]);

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

    const baseConIva = Math.max(0, subtotal - discountAmount);
    const subtotalSinIva = baseConIva / 1.16;
    const ivaAmount = baseConIva - subtotalSinIva;
    const totalConIva = baseConIva + depositAmount;
    const totalSinIva = subtotalSinIva + depositAmount;

    return {
      subtotal: baseConIva,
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
  const folioPadded = String(evt.id || '').padStart(7, '0');

  const handleSendWhatsApp = () => {
    const phone = String(evt.num_tel || '').replace(/\D/g, '');
    const clientName = evt.cliente || 'Estimado cliente';
    const msg = `Buen día ${clientName}, anexamos la cotización con #${folioPadded} mediante la URL: ${quoteUrl} en conjunto de las políticas https://sobre-la-mesa.com/web_politicas para su revisión y aprobación. Saludos`;
    const waUrl = phone
      ? `https://wa.me/${phone.length === 10 ? '52' + phone : phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleSendEmail = () => {
    const to = evt.email || '';
    const subject = `Cotización #${folioPadded} - Sobre La Mesa`;
    const body = `Buen día ${evt.cliente || ''},\n\nAnexamos la cotización #${folioPadded} en la siguiente liga:\n${quoteUrl}\n\nPolíticas:\nhttps://sobre-la-mesa.com/web_politicas\n\nSaludos.`;
    window.location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div
      className="modal fade show d-block slm-event-modal-backdrop"
      tabIndex="-1"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable" style={{ maxWidth: '920px' }}>
        <div className="modal-content shadow-lg slm-event-modal-content border-0" style={{ borderRadius: '14px' }}>
          {/* Header idéntico al legacy */}
          <div className="modal-header slm-event-modal-header py-3 px-4">
            <h6 className="modal-title fw-semibold mb-0" style={{ fontSize: '0.98rem' }}>
              Detalles No. de Evento: {folioPadded}
            </h6>
            <button type="button" className="btn-close" onClick={onClose} aria-label="Cerrar"></button>
          </div>

          <div className="modal-body px-4 py-3">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status"></div>
                <div className="text-muted small mt-2">Cargando detalles de la cotización...</div>
              </div>
            ) : (
              <>
                {/* URLs apiladas (idéntico al screenshot) */}
                {!isStaff && (
                  <div className="mb-2">
                    <label className="form-label mb-1 text-muted" style={{ fontSize: '0.78rem' }}>
                      URL de Cotización
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      style={{ cursor: 'pointer', fontSize: '0.8rem' }}
                      readOnly
                      value={quoteUrl || 'Sin URL generada'}
                      title="Clic para copiar URL de cotización"
                      onClick={() => handleCopy(quoteUrl, 'URL de cotización')}
                    />
                  </div>
                )}

                <div className="mb-4">
                  <label className="form-label mb-1 text-muted" style={{ fontSize: '0.78rem' }}>
                    URL de Orden de Logística
                  </label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    style={{ cursor: 'pointer', fontSize: '0.8rem' }}
                    readOnly
                    value={logisticsUrl || 'Sin URL generada'}
                    title="Clic para copiar URL de logística"
                    onClick={() => handleCopy(logisticsUrl, 'URL de logística')}
                  />
                </div>

                {/* Título y Fecha de Cotización */}
                <div className="d-flex justify-content-between align-items-baseline flex-wrap gap-2 mb-2">
                  <h5 className="fw-semibold mb-0">Detalle de la Cotización</h5>
                  <div className="fw-semibold" style={{ fontSize: '0.95rem' }}>
                    Fecha de Cotización: {formatDateES(evt.fecha_cotizacion)}
                  </div>
                </div>

                {/* Bloque de 2 columnas sin bordes (idéntico al legacy) */}
                <div className="row g-3 mb-4" style={{ fontSize: '0.82rem', lineHeight: 1.55 }}>
                  <div className="col-md-6">
                    <div>{evt.cliente || 'N/A'}</div>
                    {evt.empresa && (
                      <div className="fw-bold text-uppercase mb-2">{evt.empresa}</div>
                    )}
                    <div className="mt-2">
                      <strong>Dirección Entrega:</strong> {evt.domicilio_entrega || 'N/A'}
                    </div>
                    <div>
                      <strong>Dirección Recolección:</strong>{' '}
                      {evt.domicilio_recoleccion || evt.domicilio_entrega || 'N/A'}
                    </div>
                    <div>
                      <strong>Teléfono:</strong> {evt.num_tel || ''}
                    </div>
                    <div>
                      <strong>Email:</strong> {evt.email || ''}
                    </div>
                  </div>

                  <div className="col-md-6">
                    <div className="fw-bold mb-2">No. de Cotización #{folioPadded}</div>
                    <div>
                      <strong>Fecha de Evento:</strong> {formatDateES(evt.fecha_evento)}
                    </div>
                    <div>
                      <strong>Fecha de Entrega:</strong> {formatDateES(evt.fecha_entrega)}{' '}
                      {formatTimeES(evt.hora_entrega)}
                    </div>
                    <div>
                      <strong>Fecha de Recolección:</strong> {formatDateES(evt.fecha_recoleccion)}{' '}
                      {formatTimeES(evt.hora_recoleccion)}
                    </div>
                  </div>
                </div>

                {/* Tabla de Productos con Imagen + Reposición + Medidas + Permanencia */}
                <div className="table-responsive mb-4">
                  <table className="table table-striped align-middle slm-event-modal-table mb-0" style={{ fontSize: '0.8rem' }}>
                    <thead>
                      <tr>
                        <th style={{ width: '115px' }}>Imagen</th>
                        <th>Descripción</th>
                        <th className="text-center" style={{ width: '72px' }}>Cantidad</th>
                        <th className="text-center" style={{ width: '90px' }}>Permanencia</th>
                        <th className="text-end" style={{ width: '85px' }}>Precio</th>
                        <th className="text-center" style={{ width: '55px' }}>Días</th>
                        <th className="text-center" style={{ width: '78px' }}>Descuento</th>
                        <th className="text-end" style={{ width: '95px' }}>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {unifiedRows.length === 0 ? (
                        <tr>
                          <td colSpan="8" className="text-center text-muted py-4">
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
                                  colSpan="8"
                                  className={
                                    isSection
                                      ? 'fw-bold text-uppercase fst-italic py-2'
                                      : 'fst-italic text-muted py-2'
                                  }
                                >
                                  {row.content_seccion}
                                </td>
                              </tr>
                            );
                          }

                          const qty = Number(row.cantidad) || 0;
                          const unitPrice = Number(row.precio_producto) || 0;
                          const displayPrice = showSinIva ? unitPrice / 1.16 : unitPrice;
                          const days = Number(row.dias) || 1;
                          const permanencia = Number(row.permanencia) || 1;
                          const disc = Number(row.descuento) || 0;
                          const lineGross = qty * displayPrice * days;
                          const lineTotal = disc > 0 ? lineGross - lineGross * (disc / 100) : lineGross;
                          const reposicion = Number(row.precio_reposicion) || 0;
                          const imgSrc = row.imagen
                            ? `https://sobre-la-mesa.com/images/productos/${row.imagen}`
                            : 'https://sobre-la-mesa.com/images/productos/default_vacio-min.png';

                          return (
                            <tr key={`p-${row.id || idx}`}>
                              <td className="py-3">
                                <img
                                  src={imgSrc}
                                  alt={row.producto || 'Producto'}
                                  className="rounded border bg-white d-block mb-1"
                                  style={{ width: '76px', height: '76px', objectFit: 'contain' }}
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = 'https://placehold.co/76x76?text=SLM';
                                  }}
                                />
                                {reposicion > 0 && (
                                  <div style={{ fontSize: '0.7rem', lineHeight: 1.25 }}>
                                    <div className="fw-semibold">Reposición c/u:</div>
                                    <div>{formatCurrency(reposicion)}</div>
                                  </div>
                                )}
                              </td>
                              <td className="align-top py-3">
                                <div className="fw-medium text-uppercase mb-2">{row.producto || '-'}</div>
                                {row.medidas && row.medidas !== '0' && (
                                  <div style={{ fontSize: '0.75rem' }}>
                                    <div className="fw-bold">Medidas:</div>
                                    <div>{row.medidas}</div>
                                  </div>
                                )}
                              </td>
                              <td className="text-center align-top py-3">{qty}</td>
                              <td className="text-center align-top py-3">{permanencia}</td>
                              <td className="text-end align-top py-3">{formatCurrency(displayPrice)}</td>
                              <td className="text-center align-top py-3">{days}</td>
                              <td className="text-center align-top py-3">{disc}</td>
                              <td className="text-end align-top py-3">{formatCurrency(lineTotal)}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Totales (alineados a la derecha, idéntico al screenshot) */}
                {!isStaff && (
                  <div className="row justify-content-end mb-4">
                    <div className="col-md-6">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="fw-semibold" style={{ fontSize: '0.9rem' }}>Totales</span>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary rounded-pill px-3 py-0"
                          style={{ fontSize: '0.75rem' }}
                          onClick={() => setShowSinIva((prev) => !prev)}
                        >
                          <i className="bi bi-arrow-left-right me-1"></i>
                          {showSinIva ? 'Ver con IVA' : 'Ver sin IVA'}
                        </button>
                      </div>

                      <table className="table table-sm slm-event-modal-table mb-0" style={{ fontSize: '0.82rem' }}>
                        <tbody>
                          <tr>
                            <td className="fw-bold py-2">
                              {showSinIva ? 'Subtotal (sin IVA):' : 'Total con IVA:'}
                            </td>
                            <td className="text-start py-2">
                              {formatCurrency(showSinIva ? totals.subtotalSinIva : totals.subtotal)}
                            </td>
                          </tr>
                          {totals.discountPct > 0 && (
                            <tr>
                              <td className="fw-bold py-2">Descuento ({totals.discountPct}%):</td>
                              <td className="text-start text-danger py-2">
                                -{formatCurrency(totals.discountAmount)}
                              </td>
                            </tr>
                          )}
                          {!showSinIva && (
                            <tr>
                              <td className="fw-bold py-2">IVA:</td>
                              <td className="text-start py-2">{formatCurrency(totals.ivaAmount)}</td>
                            </tr>
                          )}
                          {totals.hasDeposit && (
                            <tr>
                              <td className="fw-bold py-2">Depósito en garantía:</td>
                              <td className="text-start py-2">{formatCurrency(totals.depositAmount)}</td>
                            </tr>
                          )}
                          <tr>
                            <td className="fw-bold py-2">Total:</td>
                            <td className="text-start fw-semibold py-2">
                              {formatCurrency(showSinIva ? totals.totalSinIva : totals.totalConIva)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Fila de botones de acción pill (idéntico al screenshot) */}
                <div className="d-flex flex-wrap justify-content-end gap-2 pt-2">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                    onClick={() => openEventPdfById(evt.id, showSinIva ? 'sin-iva' : 'con-iva')}
                  >
                    <i className="bi bi-printer me-1"></i> Imprimir
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm rounded-pill px-3"
                    onClick={handleSendEmail}
                  >
                    <i className="bi bi-envelope-fill me-1"></i> Enviar Correo
                  </button>
                  <button
                    type="button"
                    className="btn btn-success btn-sm rounded-pill px-3"
                    onClick={handleSendWhatsApp}
                  >
                    <i className="bi bi-whatsapp me-1"></i> Enviar WhatsApp
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm rounded-pill px-3"
                    onClick={() => openEventPdfById(evt.id, 'con-iva')}
                  >
                    <i className="bi bi-download me-1"></i> Generar PDF
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm rounded-pill px-3"
                    onClick={() => openEventPdfById(evt.id, 'sin-iva')}
                  >
                    <i className="bi bi-download me-1"></i> Generar PDF sin IVA
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm rounded-pill px-3"
                    onClick={() => openEventPdfById(evt.id, 'logistica')}
                  >
                    <i className="bi bi-download me-1"></i> Generar PDF de logística
                  </button>
                  {canShowRemision && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm rounded-pill px-3"
                      onClick={() => openEventPdfById(evt.id, 'remision')}
                    >
                      <i className="bi bi-download me-1"></i> Generar PDF Remisión
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="modal-footer slm-event-modal-footer py-2 px-4">
            <button
              type="button"
              className="btn btn-secondary btn-sm rounded-pill px-4"
              onClick={onClose}
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
