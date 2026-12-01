import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  getEventPaymentsService,
  changePaymentStatusService,
  updatePaymentConfigService,
  deleteIncomeService,
  getPaymentEvidenceUrl,
} from '../services/events.service';
import { showToast, showConfirm } from '../../../shared/utils/alerts';
import '../styles/eventModals.css';

const formatCurrency = (val) =>
  `$ ${Number(val || 0).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const FORMA_PAGO_LABELS = {
  1: 'Efectivo',
  2: 'Transferencia',
  3: 'Tarjeta',
  4: 'Cheque',
  5: 'Otro',
};

const PAYMENT_CONFIG_TYPES = [
  { id: 1, name: 'Muestra' },
  { id: 2, name: 'Promoción' },
  { id: 3, name: 'Transferencia' },
  { id: 4, name: 'Intercambio' },
  { id: 5, name: 'Efectivo' },
  { id: 6, name: 'Con Crédito' },
  { id: 7, name: 'De Contado' },
];

const getTodayYMD = () => new Date().toISOString().slice(0, 10);

const readFileAsCompressedBase64 = (file) =>
  new Promise((resolve, reject) => {
    if (!file) return resolve({ base64: '', filename: '' });

    if (file.type === 'application/pdf') {
      if (file.size > 90 * 1024) {
        return reject(new Error('El PDF excede el tamaño máximo permitido (90 KB).'));
      }
      const reader = new FileReader();
      reader.onload = () => resolve({ base64: reader.result, filename: file.name });
      reader.onerror = () => reject(new Error('Error leyendo el archivo PDF'));
      reader.readAsDataURL(file);
      return;
    }

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 900;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
          resolve({ base64: dataUrl, filename: file.name.replace(/\.[^.]+$/, '.jpg') });
        };
        img.onerror = () => reject(new Error('Error procesando la imagen'));
        img.src = ev.target.result;
      };
      reader.onerror = () => reject(new Error('Error leyendo la imagen'));
      reader.readAsDataURL(file);
      return;
    }

    reject(new Error('Formato de archivo no soportado (use imagen o PDF)'));
  });

export default function PaymentDetailsModal({ event, userRole, onClose, onUpdated }) {
  const [activeTab, setActiveTab] = useState('summary');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState(null);

  // Payment config state (Master / Admin)
  const [configTipoPago, setConfigTipoPago] = useState(1);
  const [configDeposito, setConfigDeposito] = useState(1);
  const [savingConfig, setSavingConfig] = useState(false);

  // Register movement form state
  const [paymentType, setPaymentType] = useState('save_event_payment');
  const [paymentDate, setPaymentDate] = useState(getTodayYMD());
  const [depositReturnDate, setDepositReturnDate] = useState(getTodayYMD());
  const [formaPago, setFormaPago] = useState('2');
  const [concepto, setConcepto] = useState('Pago del evento');
  const [numFactura, setNumFactura] = useState('');
  const [amount, setAmount] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [importeReal, setImporteReal] = useState('');
  const [evidenceFile, setEvidenceFile] = useState(null);

  const canManageConfig = [1, 2, 7].includes(Number(userRole));
  const canDeleteIncome = [1, 2, 7].includes(Number(userRole));

  const fetchPayments = useCallback(async () => {
    if (!event?.id) return;
    setLoading(true);
    try {
      const res = await getEventPaymentsService(event.id);
      if (res?.data) {
        setData(res.data);
        setConfigTipoPago(Number(res.data.tipo_pago ?? event.tipo_pago ?? 1));
        setConfigDeposito(Number(res.data.deposito ?? event.deposito ?? 1));
      }
    } catch {
      showToast('Error al cargar los detalles de pago', 'error');
    } finally {
      setLoading(false);
    }
  }, [event?.id, event?.tipo_pago, event?.deposito]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const summary = useMemo(() => {
    if (!data) return null;
    const q = data.responseQuoteEvent || {};
    const authorized = data.responsePagos || [];

    const subtotal = Number(q.subtotal) || 0;
    const discountAmount = q.opc_descuento ? Number(q.costo_descuento) || 0 : 0;
    const totalEvent = Math.max(0, subtotal - discountAmount);

    const depositCharge = Number(data.deposito ?? q.cobro_deposito ?? 0);
    const totalDeposit =
      depositCharge === 0 ? Number(q.deposito2) || 0 : Number(q.deposito) || 0;

    let paidEvent = 0;
    let paidDeposit = 0;
    let refundedDeposit = 0;
    let paidLossNote = 0;

    authorized.forEach((p) => {
      const imp = Number(p.importe) || 0;
      if (p.tipo_ingreso === 'Abono') paidEvent += imp;
      else if (p.tipo_ingreso === 'Deposito') paidDeposit += imp;
      else if (p.tipo_ingreso === 'Devolucion') refundedDeposit += imp;
      else if (p.tipo_ingreso === 'Deuda') paidLossNote += imp;
    });

    const eventDifference = Math.max(0, totalEvent - paidEvent);
    const depositDifference =
      depositCharge === 0 ? 0 : Math.max(0, totalDeposit - paidDeposit);
    const totalLoss = Number(data.total_nota_perdida) || 0;
    const lossDifference = Math.max(0, totalLoss - paidLossNote);
    const refundableDeposit = Math.max(0, paidDeposit - totalLoss - refundedDeposit);

    return {
      totalEvent,
      discountAmount,
      opcDescuento: Boolean(q.opc_descuento),
      paidEvent,
      eventDifference,
      depositCharge,
      totalDeposit,
      paidDeposit,
      depositDifference,
      refundedDeposit,
      refundableDeposit,
      totalLoss,
      paidLossNote,
      lossDifference,
      statusPago: Number(data.status_pago) || 0,
      statusDeposito: Number(data.status_deposito) || 0,
      statusRecibido: Number(data.status_recibido) || 0,
    };
  }, [data]);

  // Sync suggested amounts when paymentType or summary changes
  useEffect(() => {
    if (!summary) return;
    if (paymentType === 'save_event_payment') {
      setConcepto('Pago del evento');
      setAmount(summary.eventDifference.toFixed(2));
    } else if (paymentType === 'save_deposit_payment') {
      setConcepto('Pago del depósito');
      setAmount(summary.depositDifference.toFixed(2));
    } else if (paymentType === 'save_devolucion_payment') {
      setConcepto('Devolución de depósito');
      setAmount(summary.refundableDeposit.toFixed(2));
    } else if (paymentType === 'save_both_payments') {
      setConcepto('Pago de evento y depósito');
      setAmount(summary.eventDifference.toFixed(2));
      setDepositAmount(summary.depositDifference.toFixed(2));
      setImporteReal((summary.eventDifference + summary.depositDifference).toFixed(2));
    } else if (paymentType === 'save_loss_payment') {
      setConcepto('Pago de nota de pérdida');
      setAmount(summary.lossDifference.toFixed(2));
    }
  }, [paymentType, summary]);

  const handleSavePaymentConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await updatePaymentConfigService(event.id, {
        tipo_pago: Number(configTipoPago),
        deposito: Number(configDeposito),
      });
      showToast('Configuración de pago actualizada correctamente', 'success');
      await fetchPayments();
      if (onUpdated) onUpdated();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Error al actualizar configuración', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleRegisterMovement = async (e) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    const numDeposit = parseFloat(depositAmount);
    const numImporteReal = parseFloat(importeReal);

    if (paymentType === 'save_both_payments') {
      if (Number.isNaN(numAmount) || numAmount <= 0 || Number.isNaN(numDeposit) || numDeposit <= 0) {
        showToast('Ingresa montos válidos mayores a 0 para evento y depósito', 'warning');
        return;
      }
    } else if (Number.isNaN(numAmount) || numAmount <= 0) {
      showToast('Ingresa una cantidad válida mayor a 0', 'warning');
      return;
    }

    setSaving(true);
    try {
      let evidencePayload = {};
      if (evidenceFile) {
        const encoded = await readFileAsCompressedBase64(evidenceFile);
        evidencePayload = {
          evidence_base64: encoded.base64,
          evidence_filename: encoded.filename,
        };
      }

      const payload = {
        opc: paymentType,
        payment_remaining: numAmount,
        payment_date: paymentDate,
        deposit_return_date: depositReturnDate,
        concepto,
        metodo_pago: Number(formaPago) || 0,
        num_factura: numFactura || '0',
        ...evidencePayload,
      };

      if (paymentType === 'save_both_payments') {
        payload.deposit_remaining = numDeposit;
        payload.importe_real = !Number.isNaN(numImporteReal)
          ? numImporteReal
          : numAmount + numDeposit;
      }

      const res = await changePaymentStatusService(event.id, payload);
      showToast(res?.message || 'Movimiento registrado correctamente', 'success');
      setEvidenceFile(null);
      setNumFactura('');
      await fetchPayments();
      if (onUpdated) onUpdated();
      setActiveTab('history');
    } catch (err) {
      showToast(
        err?.response?.data?.message || err?.message || 'Error al guardar el movimiento',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickSettle = async (opc, label) => {
    const confirm = await showConfirm({
      title: 'Confirmar liquidación',
      text: `¿Deseas ${label.toLowerCase()} para la cotización CO-00${event.id}?`,
      confirmButtonText: 'Sí, continuar',
    });
    if (!confirm.isConfirmed) return;

    setSaving(true);
    try {
      const res = await changePaymentStatusService(event.id, { opc });
      showToast(res?.message || 'Estatus de pago actualizado', 'success');
      await fetchPayments();
      if (onUpdated) onUpdated();
    } catch (err) {
      showToast(err?.response?.data?.message || 'Error al actualizar estatus', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIncome = async (pago) => {
    const confirm = await showConfirm({
      title: '¿Eliminar movimiento?',
      text: `Se eliminará el ingreso con folio #${pago.id} (${formatCurrency(pago.importe)}).`,
      confirmButtonText: 'Sí, eliminar',
      icon: 'warning',
    });
    if (!confirm.isConfirmed) return;

    try {
      const res = await deleteIncomeService(pago.id);
      showToast(res?.message || 'Ingreso eliminado correctamente', 'success');
      await fetchPayments();
      if (onUpdated) onUpdated();
    } catch (err) {
      showToast(err?.response?.data?.message || 'No se pudo eliminar el ingreso', 'error');
    }
  };

  const renderHeaderBadges = () => {
    if (!summary) return null;

    let pagoBadge = { cls: 'bg-secondary', icon: 'bi-x-circle', text: 'Pendiente' };
    if (summary.statusPago === 1) {
      pagoBadge = { cls: 'bg-success', icon: 'bi-check-circle', text: 'Pagado' };
    } else if (summary.statusPago === 2) {
      pagoBadge = { cls: 'bg-dark', icon: 'bi-eyedropper', text: 'Muestra' };
    } else if (summary.statusPago === 3) {
      pagoBadge = { cls: 'bg-warning text-dark', icon: 'bi-clock', text: 'Anticipo' };
    }

    let depBadge = { cls: 'bg-secondary', icon: 'bi-x-circle', text: 'Pendiente' };
    if (summary.depositCharge === 0) {
      depBadge = { cls: 'bg-danger', icon: 'bi-slash-circle', text: 'No se cobra depósito' };
    } else if (summary.statusDeposito === 1) {
      depBadge = { cls: 'bg-success', icon: 'bi-check-circle', text: 'Pagado' };
    } else if (summary.statusDeposito === 2) {
      depBadge = { cls: 'bg-info text-dark', icon: 'bi-clock', text: 'Anticipo' };
    } else if (summary.statusDeposito === 3) {
      depBadge = { cls: 'bg-primary', icon: 'bi-arrow-counterclockwise', text: 'Devuelto' };
    } else if (summary.statusDeposito === 4) {
      depBadge = { cls: 'bg-warning text-dark', icon: 'bi-exclamation-circle', text: 'Devuelto con pérdidas' };
    } else if (summary.statusDeposito === 5) {
      depBadge = { cls: 'bg-danger', icon: 'bi-exclamation-triangle', text: 'Pérdidas pendientes' };
    }

    return (
      <div className="d-flex align-items-center gap-2 flex-wrap">
        <span className={`badge ${pagoBadge.cls} rounded-pill px-3 py-2`}>
          <i className={`bi ${pagoBadge.icon} me-1`}></i> Evento: {pagoBadge.text}
        </span>
        <span className={`badge ${depBadge.cls} rounded-pill px-3 py-2`}>
          <i className={`bi ${depBadge.icon} me-1`}></i> Depósito: {depBadge.text}
        </span>
      </div>
    );
  };

  const quickSettleVisibility = useMemo(() => {
    if (!summary) return { both: false, event: false, deposit: false, loss: false, any: false };
    const isDepositCharged = summary.depositCharge !== 0;
    const isEventPaid = summary.statusPago === 1;
    const isDepositPaid = summary.statusDeposito === 1;

    let both = false;
    let evtBtn = false;
    let depBtn = false;

    if (
      isDepositCharged &&
      summary.depositDifference <= 0 &&
      summary.eventDifference <= 0 &&
      !isEventPaid &&
      !isDepositPaid
    ) {
      both = true;
    } else {
      if (summary.eventDifference <= 0 && !isEventPaid) evtBtn = true;
      if (!isDepositPaid) {
        if (isDepositCharged && summary.depositDifference <= 0) depBtn = true;
        else if (!isDepositCharged && summary.paidDeposit > 0) depBtn = true;
      }
    }

    const loss =
      summary.totalLoss > 0 &&
      summary.lossDifference <= 0 &&
      summary.statusDeposito !== 4;

    return {
      both,
      event: evtBtn,
      deposit: depBtn,
      loss,
      any: both || evtBtn || depBtn || loss,
    };
  }, [summary]);

  const importeMismatch = useMemo(() => {
    if (paymentType !== 'save_both_payments') return false;
    const sum = (parseFloat(amount) || 0) + (parseFloat(depositAmount) || 0);
    const real = parseFloat(importeReal) || 0;
    return real > 0 && Math.abs(sum - real) > 0.01;
  }, [paymentType, amount, depositAmount, importeReal]);

  if (!event) return null;

  const allPagos = data?.allPagos || [];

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
          {/* Header */}
          <div className="modal-header slm-event-modal-header">
            <div className="d-flex align-items-center justify-content-between w-100 me-3 flex-wrap gap-2">
              <h5 className="modal-title fw-bold mb-0">
                <i className="bi bi-credit-card-2-front text-primary me-2"></i>
                Detalles de Pago <span className="text-primary">CO-00{event.id}</span>
              </h5>
              {renderHeaderBadges()}
            </div>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>

          <div className="modal-body p-4">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status"></div>
                <div className="text-muted small mt-2">Cargando información financiera...</div>
              </div>
            ) : (
              <>
                {/* Tabs */}
                <div className="slm-event-tabs mb-4">
                  <button
                    type="button"
                    className={`slm-event-tab-btn ${activeTab === 'summary' ? 'active' : ''}`}
                    onClick={() => setActiveTab('summary')}
                  >
                    <i className="bi bi-pie-chart me-2"></i>Resumen Financiero
                  </button>
                  <button
                    type="button"
                    className={`slm-event-tab-btn ${activeTab === 'register' ? 'active' : ''}`}
                    onClick={() => setActiveTab('register')}
                  >
                    <i className="bi bi-plus-circle me-2"></i>Registrar Movimiento
                  </button>
                  <button
                    type="button"
                    className={`slm-event-tab-btn ${activeTab === 'history' ? 'active' : ''}`}
                    onClick={() => setActiveTab('history')}
                  >
                    <i className="bi bi-clock-history me-2"></i>Historial ({allPagos.length})
                  </button>
                </div>

                {/* TAB 1: RESUMEN FINANCIERO */}
                {activeTab === 'summary' && summary && (
                  <div className="row g-3">
                    {/* Renta del Evento */}
                    <div className="col-md-6">
                      <div className="slm-event-subcard h-100">
                        <h6 className="fw-bold text-primary mb-3">
                          <i className="bi bi-receipt me-2"></i>RENTA DEL EVENTO
                        </h6>
                        <table className="table table-borderless table-sm slm-event-modal-table mb-0">
                          <tbody>
                            <tr>
                              <td className="text-muted">Total:</td>
                              <td className="text-end fw-bold">{formatCurrency(summary.totalEvent)}</td>
                            </tr>
                            {summary.opcDescuento && (
                              <tr>
                                <td className="text-muted">Descuento aplicado:</td>
                                <td className="text-end text-danger fw-bold">
                                  - {formatCurrency(summary.discountAmount)}
                                </td>
                              </tr>
                            )}
                            <tr>
                              <td className="text-muted">Pagado (autorizado):</td>
                              <td className="text-end text-success fw-bold">
                                {formatCurrency(summary.paidEvent)}
                              </td>
                            </tr>
                            <tr className="border-top">
                              <td className="fw-bold pt-2">Diferencia:</td>
                              <td
                                className={`text-end fw-bold pt-2 ${
                                  summary.eventDifference > 0 ? 'text-primary' : 'text-success'
                                }`}
                              >
                                {formatCurrency(summary.eventDifference)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Depósito */}
                    <div className="col-md-6">
                      <div className="slm-event-subcard h-100">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <h6 className="fw-bold text-primary mb-0">
                            <i className="bi bi-shield-check me-2"></i>DEPÓSITO
                          </h6>
                          {summary.depositCharge === 0 ? (
                            <span className="badge bg-danger rounded-pill">No se cobra depósito</span>
                          ) : (
                            <span className="badge bg-warning text-dark rounded-pill">Se debe pagar</span>
                          )}
                        </div>
                        <table className="table table-borderless table-sm slm-event-modal-table mb-0">
                          <tbody>
                            <tr>
                              <td className="text-muted">Total:</td>
                              <td className="text-end fw-bold">{formatCurrency(summary.totalDeposit)}</td>
                            </tr>
                            <tr>
                              <td className="text-muted">Pagado (autorizado):</td>
                              <td className="text-end text-success fw-bold">
                                {formatCurrency(summary.paidDeposit)}
                              </td>
                            </tr>
                            <tr className="border-top">
                              <td className="fw-bold pt-2">
                                {summary.depositCharge === 0 ? 'Sin depósito necesario:' : 'Diferencia:'}
                              </td>
                              <td
                                className={`text-end fw-bold pt-2 ${
                                  summary.depositDifference > 0 ? 'text-primary' : 'text-success'
                                }`}
                              >
                                {formatCurrency(summary.depositDifference)}
                              </td>
                            </tr>
                            <tr>
                              <td className="text-muted">Devuelto:</td>
                              <td className="text-end text-danger fw-bold">
                                {formatCurrency(summary.refundedDeposit)}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Nota de Pérdida */}
                    <div className="col-12">
                      <div className="slm-event-subcard">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <h6 className="fw-bold text-primary mb-0">
                            <i className="bi bi-exclamation-triangle me-2"></i>NOTA DE PÉRDIDA Y RECOLECCIÓN
                          </h6>
                          <span
                            className={`badge rounded-pill ${
                              summary.statusRecibido === 1
                                ? 'bg-danger'
                                : summary.statusRecibido === 2
                                ? 'bg-success'
                                : 'bg-secondary'
                            }`}
                          >
                            {summary.statusRecibido === 1
                              ? 'Recolectado / Registro Incompleto'
                              : summary.statusRecibido === 2
                              ? 'Recolectado / Registro Completo'
                              : 'Evento en Curso'}
                          </span>
                        </div>

                        {summary.statusRecibido === 0 ? (
                          <div className="text-muted small text-center py-2">
                            <i className="bi bi-info-circle me-2"></i>
                            El evento se encuentra en curso. La nota de pérdida se habilitará una vez realizada la recolección.
                          </div>
                        ) : (
                          <table className="table table-borderless table-sm slm-event-modal-table mb-0">
                            <tbody>
                              <tr>
                                <td className="text-muted">Total Pérdida:</td>
                                <td className="text-end fw-bold text-danger">
                                  {formatCurrency(summary.totalLoss)}
                                </td>
                              </tr>
                              <tr>
                                <td className="text-muted">Pagado (Cobros Pérdida):</td>
                                <td className="text-end text-success fw-bold">
                                  {formatCurrency(summary.paidLossNote)}
                                </td>
                              </tr>
                              <tr className="border-top">
                                <td className="fw-bold pt-2">
                                  {summary.totalLoss === 0 ? 'Sin nota de pérdida:' : 'Diferencia Pendiente:'}
                                </td>
                                <td
                                  className={`text-end fw-bold pt-2 ${
                                    summary.lossDifference > 0 ? 'text-danger' : 'text-success'
                                  }`}
                                >
                                  {formatCurrency(summary.lossDifference)}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        )}
                      </div>
                    </div>

                    {/* Configuración de Pago (Master / Admin) */}
                    {canManageConfig && (
                      <div className="col-12">
                        <div className="slm-event-subcard">
                          <h6 className="fw-bold text-primary mb-3">
                            <i className="bi bi-gear me-2"></i>Configuración de Pago
                          </h6>
                          <form onSubmit={handleSavePaymentConfig}>
                            <div className="row g-3 align-items-end">
                              <div className="col-md-5">
                                <label className="form-label small fw-bold text-muted">
                                  Forma de pago autorizada
                                </label>
                                <select
                                  className="form-select"
                                  value={configTipoPago}
                                  onChange={(e) => setConfigTipoPago(Number(e.target.value))}
                                >
                                  {PAYMENT_CONFIG_TYPES.map((t) => (
                                    <option key={t.id} value={t.id}>
                                      {t.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="col-md-5">
                                <label className="form-label small fw-bold text-muted">
                                  ¿Cobrar Depósito?
                                </label>
                                <select
                                  className="form-select"
                                  value={configDeposito}
                                  onChange={(e) => setConfigDeposito(Number(e.target.value))}
                                >
                                  <option value={1}>Sí se cobra depósito</option>
                                  <option value={0}>No se cobra depósito</option>
                                </select>
                              </div>
                              <div className="col-md-2 text-end">
                                <button
                                  type="submit"
                                  className="btn btn-primary rounded-pill w-100"
                                  disabled={savingConfig}
                                >
                                  {savingConfig ? 'Guardando...' : 'Guardar'}
                                </button>
                              </div>
                            </div>
                          </form>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 2: REGISTRAR MOVIMIENTO */}
                {activeTab === 'register' && summary && (
                  <form onSubmit={handleRegisterMovement} className="slm-event-subcard">
                    <h6 className="fw-bold text-primary mb-3">
                      <i className="bi bi-cash-coin me-2"></i>Registrar Pago / Depósito / Devolución
                    </h6>
                    <div className="row g-3">
                      <div className="col-12">
                        <label className="form-label small fw-bold text-muted text-uppercase">
                          Tipo de Registro
                        </label>
                        <select
                          className="form-select"
                          value={paymentType}
                          onChange={(e) => setPaymentType(e.target.value)}
                        >
                          <option value="save_event_payment">Evento (Abono)</option>
                          <option value="save_deposit_payment">Depósito</option>
                          {canManageConfig && (
                            <option value="save_devolucion_payment">Devolución del depósito</option>
                          )}
                          <option value="save_both_payments">
                            Ambos (Abono + Depósito en simultáneo)
                          </option>
                          <option value="save_loss_payment">Pago de pérdida (Evento)</option>
                        </select>
                      </div>

                      <div className="col-md-6">
                        <label className="form-label small fw-bold text-muted text-uppercase">
                          {paymentType === 'save_devolucion_payment'
                            ? 'Fecha de devolución'
                            : 'Fecha del pago realizado'}
                        </label>
                        <input
                          type="date"
                          className="form-control"
                          value={paymentDate}
                          onChange={(e) => setPaymentDate(e.target.value)}
                          required
                        />
                      </div>

                      {(paymentType === 'save_deposit_payment' ||
                        paymentType === 'save_devolucion_payment' ||
                        paymentType === 'save_both_payments') && (
                        <div className="col-md-6">
                          <label className="form-label small fw-bold text-muted text-uppercase">
                            Fecha de devolución del depósito
                          </label>
                          <input
                            type="date"
                            className="form-control"
                            value={depositReturnDate}
                            onChange={(e) => setDepositReturnDate(e.target.value)}
                          />
                        </div>
                      )}

                      <div className="col-md-6">
                        <label className="form-label small fw-bold text-muted text-uppercase">
                          Método de pago
                        </label>
                        <select
                          className="form-select"
                          value={formaPago}
                          onChange={(e) => setFormaPago(e.target.value)}
                        >
                          <option value="1">Efectivo</option>
                          <option value="2">Transferencia</option>
                          <option value="3">Tarjeta</option>
                          <option value="4">Cheque</option>
                          <option value="5">Otro</option>
                        </select>
                      </div>

                      <div className="col-md-6">
                        <label className="form-label small fw-bold text-muted text-uppercase">
                          Concepto
                        </label>
                        <input
                          type="text"
                          maxLength={45}
                          className="form-control"
                          value={concepto}
                          onChange={(e) => setConcepto(e.target.value)}
                          placeholder="Concepto del movimiento"
                        />
                      </div>

                      <div className="col-md-6">
                        <label className="form-label small fw-bold text-muted text-uppercase">
                          Número de Factura (opcional)
                        </label>
                        <input
                          type="text"
                          maxLength={50}
                          className="form-control"
                          value={numFactura}
                          onChange={(e) => setNumFactura(e.target.value)}
                          placeholder="Ej. F-1024"
                        />
                      </div>

                      <div className="col-md-6">
                        <label className="form-label small fw-bold text-muted text-uppercase">
                          Evidencia (imagen o PDF)
                        </label>
                        <input
                          type="file"
                          className="form-control"
                          accept="image/*,application/pdf"
                          onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                        />
                      </div>

                      {paymentType === 'save_both_payments' && (
                        <div className="col-12">
                          <label className="form-label small fw-bold text-muted text-uppercase">
                            Importe Real del Comprobante (Suma Abono + Depósito)
                          </label>
                          <div className="input-group">
                            <span className="input-group-text">$</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="form-control"
                              value={importeReal}
                              onChange={(e) => setImporteReal(e.target.value)}
                            />
                          </div>
                          {importeMismatch && (
                            <div className="alert alert-warning py-2 px-3 small mt-2 mb-0">
                              <i className="bi bi-exclamation-triangle me-1"></i>
                              La suma de Monto Evento + Monto Depósito no coincide con el Importe Real.
                            </div>
                          )}
                        </div>
                      )}

                      <div className={paymentType === 'save_both_payments' ? 'col-md-6' : 'col-12'}>
                        <label className="form-label small fw-bold text-muted text-uppercase">
                          {paymentType === 'save_deposit_payment'
                            ? 'Monto Depósito'
                            : paymentType === 'save_devolucion_payment'
                            ? 'Monto Devolución'
                            : paymentType === 'save_loss_payment'
                            ? 'Monto Nota de Pérdida'
                            : 'Monto Evento (Abono)'}
                        </label>
                        <div className="input-group">
                          <span className="input-group-text">$</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="form-control"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      {paymentType === 'save_both_payments' && (
                        <div className="col-md-6">
                          <label className="form-label small fw-bold text-muted text-uppercase">
                            Monto Depósito
                          </label>
                          <div className="input-group">
                            <span className="input-group-text">$</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="form-control"
                              value={depositAmount}
                              onChange={(e) => setDepositAmount(e.target.value)}
                              required
                            />
                          </div>
                        </div>
                      )}

                      <div className="col-12 pt-2">
                        <button
                          type="submit"
                          className="btn btn-primary rounded-pill w-100 py-2 fw-semibold"
                          disabled={saving}
                        >
                          {saving ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-2"></span>
                              Guardando...
                            </>
                          ) : (
                            <>
                              <i className="bi bi-save me-2"></i>Guardar Movimiento
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* TAB 3: HISTORIAL DE PAGOS */}
                {activeTab === 'history' && (
                  <div className="table-responsive">
                    <table className="table table-striped slm-event-modal-table mb-0">
                      <thead>
                        <tr>
                          <th className="text-center">Folio</th>
                          <th>Fecha</th>
                          <th>Tipo</th>
                          <th>Forma Pago</th>
                          <th>Concepto</th>
                          <th className="text-end">Importe</th>
                          <th className="text-center">Estatus</th>
                          <th className="text-center">Evidencia</th>
                          {canDeleteIncome && <th className="text-center">Acción</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {allPagos.length === 0 ? (
                          <tr>
                            <td colSpan={canDeleteIncome ? 9 : 8} className="text-center text-muted py-4">
                              No hay movimientos de pago registrados para esta cotización.
                            </td>
                          </tr>
                        ) : (
                          allPagos.map((p) => {
                            const statusBadge =
                              p.status === 2
                                ? { cls: 'bg-success', label: 'Autorizado' }
                                : p.status === 1
                                ? { cls: 'bg-warning text-dark', label: 'Pendiente' }
                                : p.status === 3
                                ? { cls: 'bg-info text-dark', label: 'Ingresado' }
                                : { cls: 'bg-danger', label: 'Rechazado' };

                            return (
                              <tr key={p.id}>
                                <td className="text-center fw-bold">#{p.id}</td>
                                <td>{p.fecha || '-'}</td>
                                <td>
                                  <span className="badge bg-primary bg-opacity-10 text-primary">
                                    {p.tipo_ingreso}
                                  </span>
                                </td>
                                <td>{FORMA_PAGO_LABELS[p.forma_pago] || '-'}</td>
                                <td>
                                  <div>{p.concepto || '-'}</div>
                                  {p.num_factura && p.num_factura !== '0' && (
                                    <small className="text-muted">Factura: {p.num_factura}</small>
                                  )}
                                </td>
                                <td className="text-end fw-bold">{formatCurrency(p.importe)}</td>
                                <td className="text-center">
                                  <span className={`badge rounded-pill ${statusBadge.cls}`}>
                                    {statusBadge.label}
                                  </span>
                                </td>
                                <td className="text-center">
                                  {p.comprobante ? (
                                    <a
                                      href={getPaymentEvidenceUrl(p.comprobante)}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="btn btn-sm btn-outline-primary rounded-pill px-2 py-0"
                                      title="Ver comprobante"
                                    >
                                      <i className="bi bi-paperclip"></i>
                                    </a>
                                  ) : (
                                    <span className="text-muted small">-</span>
                                  )}
                                </td>
                                {canDeleteIncome && (
                                  <td className="text-center">
                                    {p.status !== 2 ? (
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline-danger rounded-pill px-2 py-0"
                                        title="Eliminar ingreso"
                                        onClick={() => handleDeleteIncome(p)}
                                      >
                                        <i className="bi bi-trash"></i>
                                      </button>
                                    ) : (
                                      <span className="text-muted small" title="Autorizado">
                                        <i className="bi bi-lock"></i>
                                      </span>
                                    )}
                                  </td>
                                )}
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* ACCIONES RÁPIDAS DE LIQUIDACIÓN */}
                {quickSettleVisibility.any && (
                  <div className="slm-event-subcard mt-4">
                    <h6 className="fw-bold mb-3">
                      <i className="bi bi-lightning-charge-fill text-warning me-2"></i>
                      Acciones Rápidas de Liquidación
                    </h6>
                    <div className="d-flex flex-column gap-2">
                      {quickSettleVisibility.both && (
                        <button
                          type="button"
                          className="btn btn-success rounded-pill fw-bold"
                          disabled={saving}
                          onClick={() =>
                            handleQuickSettle(
                              'liquidar-evento-y-deposito',
                              'Marcar como pagados Evento y Depósito'
                            )
                          }
                        >
                          <i className="bi bi-check2-all me-2"></i>
                          Marcar como pagados Evento y Depósito
                        </button>
                      )}
                      {quickSettleVisibility.event && (
                        <button
                          type="button"
                          className="btn btn-outline-primary rounded-pill fw-bold"
                          disabled={saving}
                          onClick={() =>
                            handleQuickSettle('liquidar-evento', 'Marcar como pagado (Evento)')
                          }
                        >
                          <i className="bi bi-check-circle me-2"></i>
                          Marcar como pagado (Evento)
                        </button>
                      )}
                      {quickSettleVisibility.deposit && (
                        <button
                          type="button"
                          className="btn btn-outline-info rounded-pill fw-bold"
                          disabled={saving}
                          onClick={() =>
                            handleQuickSettle('liquidar-deposito', 'Marcar depósito pagado')
                          }
                        >
                          <i className="bi bi-shield-check me-2"></i>
                          Marcar depósito pagado
                        </button>
                      )}
                      {quickSettleVisibility.loss && (
                        <button
                          type="button"
                          className="btn btn-outline-danger rounded-pill fw-bold"
                          disabled={saving}
                          onClick={() =>
                            handleQuickSettle(
                              'liquidar-nota-perdida',
                              'Marcar como nota de pérdida pagada'
                            )
                          }
                        >
                          <i className="bi bi-exclamation-triangle me-2"></i>
                          Marcar como nota de pérdida pagada
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="modal-footer slm-event-modal-footer">
            <button
              type="button"
              className="btn btn-secondary rounded-pill px-4"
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
