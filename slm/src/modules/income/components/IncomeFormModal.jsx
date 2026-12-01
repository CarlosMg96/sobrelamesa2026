import React, { useEffect, useState } from 'react';
import { showToast } from '../../../shared/utils/alerts';
import {
    createIncomeService,
    updateIncomeService,
} from '../services/income.service';

const getTodayYMD = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
    ).padStart(2, '0')}`;
};

const INITIAL_FORM = {
    evento_id: '',
    tipo_ingreso: 'Abono',
    forma_pago: '2',
    fecha: getTodayYMD(),
    fecha_devolucion: '',
    importe_real: '',
    importe: '',
    num_factura: '0',
    concepto: '',
};

export default function IncomeFormModal({ open, editingItem, defaultEventoId, onClose, onSaved }) {
    const isEdit = Boolean(editingItem);
    const [form, setForm] = useState(INITIAL_FORM);
    const [evidenceBase64, setEvidenceBase64] = useState('');
    const [evidenceFilename, setEvidenceFilename] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!open) return;
        if (editingItem) {
            setForm({
                evento_id: String(editingItem.evento_id || ''),
                tipo_ingreso: editingItem.tipo_ingreso || 'Abono',
                forma_pago: String(editingItem.forma_pago ?? '2'),
                fecha: editingItem.fecha ? String(editingItem.fecha).slice(0, 10) : getTodayYMD(),
                fecha_devolucion: editingItem.fecha_devolucion
                    ? String(editingItem.fecha_devolucion).slice(0, 10)
                    : '',
                importe_real: String(editingItem.importe_real ?? ''),
                importe: String(editingItem.importe ?? ''),
                num_factura: editingItem.num_factura || '0',
                concepto: editingItem.concepto || '',
            });
        } else {
            setForm({
                ...INITIAL_FORM,
                evento_id: defaultEventoId ? String(defaultEventoId) : '',
                fecha: getTodayYMD(),
            });
        }
        setEvidenceBase64('');
        setEvidenceFilename('');
    }, [open, editingItem, defaultEventoId]);

    if (!open) return null;

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => {
            const next = { ...prev, [name]: value };
            // Sincronizar importe con importe_real al crear si el usuario no ha tocado importe
            if (!isEdit && name === 'importe_real' && (prev.importe === '' || prev.importe === prev.importe_real)) {
                next.importe = value;
            }
            return next;
        });
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) {
            setEvidenceBase64('');
            setEvidenceFilename('');
            return;
        }
        if (file.size > 6 * 1024 * 1024) {
            showToast('El archivo excede el límite de 6 MB', 'warning');
            e.target.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setEvidenceBase64(String(reader.result || ''));
            setEvidenceFilename(file.name);
        };
        reader.readAsDataURL(file);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const eventoIdNum = Number(form.evento_id);
        const importeNum = Number(form.importe);
        const importeRealNum =
            form.importe_real !== '' ? Number(form.importe_real) : importeNum;

        if (!isEdit && (!eventoIdNum || eventoIdNum <= 0)) {
            showToast('Ingresa un número de evento válido', 'warning');
            return;
        }
        if (!Number.isFinite(importeNum) || importeNum <= 0) {
            showToast('El saldo ocupado / importe debe ser mayor a 0', 'warning');
            return;
        }
        if (!Number.isFinite(importeRealNum) || importeRealNum < 0) {
            showToast('El importe real debe ser un número válido', 'warning');
            return;
        }

        const payload = {
            tipo_ingreso: form.tipo_ingreso,
            forma_pago: Number(form.forma_pago),
            fecha: form.fecha,
            fecha_devolucion:
                form.tipo_ingreso === 'Deposito' || form.tipo_ingreso === 'Devolucion'
                    ? form.fecha_devolucion || null
                    : null,
            importe_real: importeRealNum,
            importe: importeNum,
            num_factura: form.num_factura.trim() || '0',
            concepto: form.concepto.trim(),
        };

        if (!isEdit) {
            payload.evento_id = eventoIdNum;
        }
        if (evidenceBase64) {
            payload.evidenceBase64 = evidenceBase64;
            payload.evidenceFilename = evidenceFilename;
        }

        setSubmitting(true);
        try {
            const res = isEdit
                ? await updateIncomeService(editingItem.id, payload)
                : await createIncomeService(payload);

            showToast(
                res?.message || (isEdit ? 'Ingreso actualizado' : 'Ingreso registrado'),
                'success'
            );
            onSaved?.();
            onClose();
        } catch (err) {
            const msg =
                err?.response?.data?.message ||
                (isEdit ? 'Error al actualizar el ingreso' : 'Error al registrar el ingreso');
            showToast(msg, 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const showReturnDate =
        form.tipo_ingreso === 'Deposito' || form.tipo_ingreso === 'Devolucion';

    return (
        <div
            className="inc-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={onClose}
        >
            <div
                className="inc-modal-dialog"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="inc-modal-header">
                    <h5 className="inc-modal-title">
                        <i className={`bi ${isEdit ? 'bi-pencil-square' : 'bi-plus-circle'} text-primary`}></i>
                        {isEdit
                            ? `Editar Ingreso — Folio 00${editingItem.id}`
                            : 'Registrar Nuevo Ingreso'}
                    </h5>
                    <button
                        type="button"
                        className="inc-modal-close"
                        onClick={onClose}
                        aria-label="Cerrar"
                    >
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="inc-modal-body">
                        <div className="row g-3">
                            <div className="col-md-4">
                                <label className="inc-form-label" htmlFor="inc_evento_id">
                                    No. Evento *
                                </label>
                                <input
                                    id="inc_evento_id"
                                    name="evento_id"
                                    type="number"
                                    min="1"
                                    className="inc-form-control"
                                    value={form.evento_id}
                                    onChange={handleChange}
                                    disabled={isEdit}
                                    placeholder="Ej. 12930"
                                    required
                                />
                            </div>

                            <div className="col-md-4">
                                <label className="inc-form-label" htmlFor="inc_tipo_ingreso">
                                    Tipo de Ingreso *
                                </label>
                                <select
                                    id="inc_tipo_ingreso"
                                    name="tipo_ingreso"
                                    className="inc-form-control"
                                    value={form.tipo_ingreso}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="Abono">Anticipo / Abono</option>
                                    <option value="Deposito">Depósito</option>
                                    <option value="Devolucion">Devolución</option>
                                    <option value="Deuda">Nota de pérdida / Deuda</option>
                                </select>
                            </div>

                            <div className="col-md-4">
                                <label className="inc-form-label" htmlFor="inc_forma_pago">
                                    Método de Pago *
                                </label>
                                <select
                                    id="inc_forma_pago"
                                    name="forma_pago"
                                    className="inc-form-control"
                                    value={form.forma_pago}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="1">Efectivo</option>
                                    <option value="2">Transferencia</option>
                                    <option value="3">Crédito</option>
                                </select>
                            </div>

                            <div className="col-md-6">
                                <label className="inc-form-label" htmlFor="inc_importe_real">
                                    Importe Recibido (MXN) *
                                </label>
                                <input
                                    id="inc_importe_real"
                                    name="importe_real"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    className="inc-form-control"
                                    value={form.importe_real}
                                    onChange={handleChange}
                                    placeholder="0.00"
                                    required
                                />
                            </div>

                            <div className="col-md-6">
                                <label className="inc-form-label" htmlFor="inc_importe">
                                    Saldo Ocupado (MXN) *
                                </label>
                                <input
                                    id="inc_importe"
                                    name="importe"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    className="inc-form-control"
                                    value={form.importe}
                                    onChange={handleChange}
                                    placeholder="0.00"
                                    required
                                />
                            </div>

                            <div className={showReturnDate ? 'col-md-4' : 'col-md-6'}>
                                <label className="inc-form-label" htmlFor="inc_fecha">
                                    Fecha de Pago *
                                </label>
                                <input
                                    id="inc_fecha"
                                    name="fecha"
                                    type="date"
                                    className="inc-form-control"
                                    value={form.fecha}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            {showReturnDate && (
                                <div className="col-md-4">
                                    <label className="inc-form-label" htmlFor="inc_fecha_devolucion">
                                        Fecha Devolución
                                    </label>
                                    <input
                                        id="inc_fecha_devolucion"
                                        name="fecha_devolucion"
                                        type="date"
                                        className="inc-form-control"
                                        value={form.fecha_devolucion}
                                        onChange={handleChange}
                                    />
                                </div>
                            )}

                            <div className={showReturnDate ? 'col-md-4' : 'col-md-6'}>
                                <label className="inc-form-label" htmlFor="inc_num_factura">
                                    No. Factura / Referencia
                                </label>
                                <input
                                    id="inc_num_factura"
                                    name="num_factura"
                                    type="text"
                                    maxLength={50}
                                    className="inc-form-control"
                                    value={form.num_factura}
                                    onChange={handleChange}
                                    placeholder="0"
                                />
                            </div>

                            <div className="col-12">
                                <label className="inc-form-label" htmlFor="inc_concepto">
                                    Concepto
                                </label>
                                <input
                                    id="inc_concepto"
                                    name="concepto"
                                    type="text"
                                    maxLength={45}
                                    className="inc-form-control"
                                    value={form.concepto}
                                    onChange={handleChange}
                                    placeholder="Ej. Anticipo 50% renta de mobiliario"
                                />
                            </div>

                            <div className="col-12">
                                <label className="inc-form-label" htmlFor="inc_comprobante">
                                    Comprobante (Imagen o PDF, máx. 6 MB)
                                </label>
                                <input
                                    id="inc_comprobante"
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="inc-form-control"
                                    onChange={handleFileChange}
                                />
                                {evidenceFilename && (
                                    <small className="text-success d-block mt-1">
                                        <i className="bi bi-paperclip me-1"></i>
                                        Archivo seleccionado: {evidenceFilename}
                                    </small>
                                )}
                                {isEdit && !evidenceFilename && editingItem?.comprobante && (
                                    <small className="text-muted d-block mt-1">
                                        Comprobante actual: {editingItem.comprobante} (sube otro archivo para reemplazarlo)
                                    </small>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="inc-modal-footer">
                        <button
                            type="button"
                            className="btn btn-light rounded-pill px-4 btn-sm"
                            onClick={onClose}
                            disabled={submitting}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary rounded-pill px-4 btn-sm"
                            disabled={submitting}
                        >
                            {submitting ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                                    Guardando...
                                </>
                            ) : isEdit ? (
                                'Guardar Cambios'
                            ) : (
                                'Registrar Ingreso'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
