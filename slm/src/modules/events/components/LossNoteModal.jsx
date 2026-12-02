import React, { useEffect, useState, useCallback } from 'react';
import {
  getLossNoteService,
  updateQuantityReceivedService,
} from '../services/events.service';
import { openEventPdfById } from '../utils/quotePdfTemplate';
import { showToast } from '../../../shared/utils/alerts';
import '../styles/eventModals.css';

const formatCurrency = (val) =>
  `$ ${Number(val || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function LossNoteModal({ event, userRole, onClose, onUpdated }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [receivedDrafts, setReceivedDrafts] = useState({});
  const [savingRowId, setSavingRowId] = useState(null);

  const canEditReceived = [1, 2, 4].includes(Number(userRole));

  const fetchLossNote = useCallback(async () => {
    if (!event?.id) return;
    setLoading(true);
    try {
      const res = await getLossNoteService(event.id);
      if (res?.data) {
        setData(res.data);
        const drafts = {};
        (res.data.allProducts || []).forEach((p) => {
          drafts[p.id] = p.cantidad_recibida;
        });
        setReceivedDrafts(drafts);
      }
    } catch {
      showToast('Error al cargar la nota de pérdida', 'error');
    } finally {
      setLoading(false);
    }
  }, [event?.id]);

  useEffect(() => {
    fetchLossNote();
  }, [fetchLossNote]);

  const handleSaveReceived = async (item) => {
    const newQty = parseInt(receivedDrafts[item.id], 10);
    if (Number.isNaN(newQty) || newQty < 0 || newQty > item.cantidad) {
      showToast(`La cantidad recibida debe estar entre 0 y ${item.cantidad}`, 'warning');
      return;
    }

    setSavingRowId(item.id);
    try {
      await updateQuantityReceivedService(event.id, {
        detalle_id: item.id,
        producto_id: item.producto_id,
        cantidad_recibida: newQty,
      });
      showToast('Cantidad recibida actualizada', 'success');
      await fetchLossNote();
      if (onUpdated) onUpdated();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Error al actualizar cantidad recibida', 'error');
    } finally {
      setSavingRowId(null);
    }
  };

  if (!event) return null;

  const rows = showAllProducts ? data?.allProducts || [] : data?.lossProducts || [];
  const lossTotals = data?.responseProdLoss || { subtotal: 0, iva: 0, total: 0 };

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
                <i className="bi bi-file-earmark-text text-warning me-2"></i>
                Nota de Pérdida — CO-00{event.id}
              </h5>
              {data?.message && (
                <small className="text-muted">{data.message}</small>
              )}
            </div>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>

          <div className="modal-body p-4">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status"></div>
                <div className="text-muted small mt-2">Cargando productos...</div>
              </div>
            ) : (
              <>
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge bg-warning text-dark rounded-pill px-3 py-2">
                      Con faltante: {(data?.lossProducts || []).length}
                    </span>
                    <span className="badge bg-secondary rounded-pill px-3 py-2">
                      Total productos: {(data?.allProducts || []).length}
                    </span>
                  </div>

                  <div className="form-check form-switch mb-0">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="switchShowAllLossProducts"
                      checked={showAllProducts}
                      onChange={(e) => setShowAllProducts(e.target.checked)}
                    />
                    <label className="form-check-label small" htmlFor="switchShowAllLossProducts">
                      Mostrar todos los productos del evento
                    </label>
                  </div>
                </div>

                <div className="table-responsive mb-4">
                  <table className="table table-striped slm-event-modal-table mb-0">
                    <thead>
                      <tr>
                        <th className="text-center">#</th>
                        <th>Producto</th>
                        <th className="text-center">Cantidad</th>
                        <th className="text-center" style={{ minWidth: 150 }}>
                          Recibida
                        </th>
                        <th className="text-center">Perdida</th>
                        <th className="text-end">Precio Reposición</th>
                        <th className="text-center">Desc.</th>
                        <th className="text-end">Subtotal Pérdida</th>
                        <th className="text-center">Creado por</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan="9" className="text-center fst-italic text-muted py-4">
                            No hay productos con nota de pérdida
                          </td>
                        </tr>
                      ) : (
                        rows.map((item) => {
                          const draftVal =
                            receivedDrafts[item.id] !== undefined
                              ? receivedDrafts[item.id]
                              : item.cantidad_recibida;
                          const lostQty = Math.max(
                            0,
                            Number(item.cantidad) - (parseInt(draftVal, 10) || 0)
                          );
                          const repPrice = Number(item.precio_reposicion) || 0;
                          const noteDisc = Number(item.nota_descuento) || 0;
                          const rawSubtotal = lostQty * repPrice;
                          const lineSubtotal =
                            noteDisc > 0
                              ? rawSubtotal - rawSubtotal * (noteDisc / 100)
                              : rawSubtotal;
                          const hasChanged =
                            Number(draftVal) !== Number(item.cantidad_recibida);

                          return (
                            <tr key={item.id}>
                              <td className="text-center text-muted">{item.row_position}</td>
                              <td>
                                <div className="fw-semibold">{item.producto}</div>
                                {item.clave && (
                                  <small className="text-muted">{item.clave}</small>
                                )}
                              </td>
                              <td className="text-center fw-semibold">{item.cantidad}</td>
                              <td className="text-center">
                                {canEditReceived ? (
                                  <div className="input-group input-group-sm justify-content-center">
                                    <input
                                      type="number"
                                      min="0"
                                      max={item.cantidad}
                                      className="form-control text-center"
                                      style={{ maxWidth: 75 }}
                                      value={draftVal}
                                      onChange={(e) =>
                                        setReceivedDrafts((prev) => ({
                                          ...prev,
                                          [item.id]: e.target.value,
                                        }))
                                      }
                                    />
                                    <button
                                      type="button"
                                      className={`btn ${
                                        hasChanged ? 'btn-primary' : 'btn-outline-secondary'
                                      }`}
                                      disabled={savingRowId === item.id || !hasChanged}
                                      onClick={() => handleSaveReceived(item)}
                                      title="Guardar cantidad recibida"
                                    >
                                      {savingRowId === item.id ? (
                                        <span className="spinner-border spinner-border-sm"></span>
                                      ) : (
                                        <i className="bi bi-check-lg"></i>
                                      )}
                                    </button>
                                  </div>
                                ) : (
                                  <span>{item.cantidad_recibida}</span>
                                )}
                              </td>
                              <td className="text-center">
                                <span
                                  className={`badge rounded-pill ${
                                    lostQty > 0 ? 'bg-danger' : 'bg-success'
                                  }`}
                                >
                                  {lostQty}
                                </span>
                              </td>
                              <td className="text-end">{formatCurrency(repPrice)}</td>
                              <td className="text-center">
                                {item.descuento ? `${item.descuento}%` : '0%'}
                              </td>
                              <td className="text-end fw-bold text-danger">
                                {formatCurrency(lineSubtotal)}
                              </td>
                              <td className="text-center small text-muted">
                                {item.agregado_por || '-'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Resumen de Nota de Pérdida */}
                <div className="row justify-content-end">
                  <div className="col-md-5">
                    <div className="slm-event-subcard">
                      <table className="table table-borderless table-sm slm-event-modal-table mb-0">
                        <tbody>
                          <tr>
                            <td className="text-muted">Subtotal Pérdida:</td>
                            <td className="text-end fw-semibold">
                              {formatCurrency(lossTotals.subtotal)}
                            </td>
                          </tr>
                          <tr>
                            <td className="text-muted">IVA (incluido):</td>
                            <td className="text-end">{formatCurrency(lossTotals.iva)}</td>
                          </tr>
                          <tr className="border-top">
                            <td className="fw-bold pt-2 fs-6">Total Nota de Pérdida:</td>
                            <td className="text-end fw-bold pt-2 fs-6 text-danger">
                              {formatCurrency(lossTotals.total)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="modal-footer slm-event-modal-footer d-flex justify-content-between">
            <button
              type="button"
              className="btn btn-primary rounded-pill px-4 fw-semibold"
              onClick={() => openEventPdfById(event.id, 'faltantes')}
            >
              <i className="bi bi-file-earmark-pdf me-1"></i> Generar PDF Faltantes
            </button>
            <button
              type="button"
              className="btn btn-warning rounded-pill px-4 fw-semibold"
              onClick={onClose}
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
