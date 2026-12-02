import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { showAlert, showToast } from '../../../shared/utils/alerts';
import SignaturePadCanvas from '../components/SignaturePadCanvas';
import {
    formatCurrency,
    formatLongSpanishDate,
    formatScheduleText,
    formatTime12h,
    getProductImageUrl,
    getPublicQuote,
    getQuotePdfUrl,
    getSignatureImageUrl,
    signPublicQuote,
} from '../services/public.service';
import '../styles/public.css';

const STATUS_BADGE_MAP = {
    1: { bg: 'bg-warning-subtle text-warning-emphasis border-warning-subtle', label: 'Cotizando' },
    2: { bg: 'bg-success-subtle text-success border-success-subtle', label: 'Confirmado' },
    3: { bg: 'bg-danger-subtle text-danger border-danger-subtle', label: 'Cancelado' },
    4: { bg: 'bg-primary-subtle text-primary border-primary-subtle', label: 'Finalizado' },
    5: { bg: 'bg-info-subtle text-info-emphasis border-info-subtle', label: 'Autorizado' },
};

const PublicQuotePage = () => {
    const { token } = useParams();
    const signaturePadRef = useRef(null);

    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [quoteData, setQuoteData] = useState(null);

    const [policiesOpen, setPoliciesOpen] = useState(false);
    const [signatureModalOpen, setSignatureModalOpen] = useState(false);
    const [correctDatos, setCorrectDatos] = useState(true);
    const [acceptPoliticas, setAcceptPoliticas] = useState(false);
    const [signatureEmpty, setSignatureEmpty] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [lightboxItem, setLightboxItem] = useState(null);

    const fetchQuote = useCallback(async () => {
        if (!token) {
            setErrorMessage('Enlace de cotización inválido.');
            setLoading(false);
            return;
        }
        setLoading(true);
        setErrorMessage('');
        try {
            const response = await getPublicQuote(token);
            if (response?.status === 200 && response?.data) {
                setQuoteData(response.data);
                setCorrectDatos(
                    response.data.event?.correct_datos !== undefined
                        ? Boolean(response.data.event.correct_datos) || !response.data.event?.is_quote_signed
                        : true
                );
                setAcceptPoliticas(Boolean(response.data.event?.accept_politicas));
            } else {
                setErrorMessage(
                    response?.message || 'No se encontró la cotización solicitada.'
                );
            }
        } catch (err) {
            const serverMsg = err?.response?.data?.message;
            setErrorMessage(
                serverMsg ||
                    'No fue posible cargar la cotización. Favor de contactar a tu Table Solver.'
            );
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        document.title = 'Sobre La Mesa | Cotización';
        fetchQuote();
    }, [fetchQuote]);

    const handleSignSubmit = async (e) => {
        e.preventDefault();
        if (!correctDatos || !acceptPoliticas) {
            showToast(
                'Debes confirmar tus datos y aceptar las políticas de Sobre La Mesa.',
                'warning'
            );
            return;
        }
        if (!signaturePadRef.current || signaturePadRef.current.isEmpty()) {
            showToast('La firma es requerida para aceptar la cotización.', 'warning');
            return;
        }

        const signatureBase64 = signaturePadRef.current.toDataURL();
        setSubmitting(true);
        try {
            const res = await signPublicQuote(token, {
                signatureBase64,
                correct_datos: correctDatos,
                accept_politicas: acceptPoliticas,
            });
            if (res?.status === 200 && res?.data) {
                signaturePadRef.current.clear();
                setSignatureEmpty(true);
                setSignatureModalOpen(false);
                setPoliciesOpen(false);
                setQuoteData((prev) =>
                    prev
                        ? {
                              ...prev,
                              event: {
                                  ...prev.event,
                                  firma: res.data.firma,
                                  firma_url: res.data.firma_url,
                                  is_quote_signed: true,
                                  status_firmas: res.data.status_firmas,
                                  accept_politicas: true,
                                  correct_datos: res.data.correct_datos,
                              },
                          }
                        : prev
                );
                await showAlert({
                    title: '¡Cotización Firmada!',
                    text: 'Se ha registrado tu firma y confirmación con éxito.',
                    icon: 'success',
                });
            } else {
                showToast(
                    res?.message || 'Hubo un error al guardar la firma.',
                    'error'
                );
            }
        } catch (err) {
            const msg =
                err?.response?.data?.message ||
                'Ocurrió un error al firmar la cotización.';
            showToast(msg, 'error');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="slm-public-page d-flex align-items-center justify-content-center">
                <div className="text-center">
                    <div
                        className="spinner-border slm-brand-accent"
                        role="status"
                    >
                        <span className="visually-hidden">Cargando...</span>
                    </div>
                    <p className="text-muted mt-3 mb-0">
                        Cargando detalle de la cotización...
                    </p>
                </div>
            </div>
        );
    }

    if (errorMessage || !quoteData) {
        return (
            <div className="slm-public-page d-flex align-items-center justify-content-center">
                <div className="slm-public-container slm-public-container--narrow">
                    <div className="slm-public-card text-center py-5">
                        <img
                            src="/logos/icono_logo_04.png"
                            alt="Sobre La Mesa"
                            className="slm-public-logo mb-3"
                            onError={(e) => {
                                e.currentTarget.src = '/logos/logo_04.png';
                            }}
                        />
                        <h2 className="fw-bold text-dark mb-2">
                            No encontramos tu cotización
                        </h2>
                        <p className="text-muted mb-4">{errorMessage}</p>
                        <p className="small text-secondary mb-0">
                            Favor de contactar a tu Table Solver para verificar el
                            enlace.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    const { event, items, totals, policies } = quoteData;
    const statusBadge = STATUS_BADGE_MAP[event.estatus] || STATUS_BADGE_MAP[1];
    const clientDisplayName =
        event.cliente_nombre || event.empresa_nombre || 'Cliente';
    const pdfUrl = getQuotePdfUrl(event.id);
    const signatureImgUrl = getSignatureImageUrl(event.firma_url);
    const colCount = totals.has_item_discounts ? 8 : 7;

    let itemIndex = 0;

    return (
        <div className="slm-public-page">
            <div className="slm-public-container">
                <div className="slm-public-card">
                    {/* Encabezado */}
                    <div className="row align-items-center g-3 pb-4 border-bottom">
                        <div className="col-md-7">
                            <div className="d-flex align-items-center gap-3">
                                <img
                                    src="/logos/icono_logo_04.png"
                                    alt="Sobre La Mesa"
                                    className="slm-public-logo"
                                    onError={(e) => {
                                        e.currentTarget.src = '/logos/logo_04.png';
                                    }}
                                />
                                <div>
                                    <h1 className="h4 fw-bold text-dark mb-1">
                                        Detalle de la Cotización
                                    </h1>
                                    <p className="text-muted small mb-0">
                                        Sobre la Mesa — RFC: BNM191003N42
                                    </p>
                                    {event.tipo_evento_nombre && (
                                        <span className="badge bg-light text-secondary border mt-1">
                                            {event.tipo_evento_nombre}
                                            {event.no_personas
                                                ? ` · ${event.no_personas} personas`
                                                : ''}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="col-md-5 text-md-end">
                            <div className="slm-folio-badge">
                                <i className="bi bi-file-earmark-text" />
                                No. de Cotización
                            </div>
                            <div className="slm-folio-number">#{event.folio}</div>
                            <div className="d-flex justify-content-md-end flex-wrap gap-2 mt-1">
                                <span
                                    className={`badge border rounded-pill px-3 py-2 ${statusBadge.bg}`}
                                >
                                    {statusBadge.label}
                                </span>
                                {event.is_quote_signed && (
                                    <span className="badge bg-success-subtle text-success border border-success-subtle rounded-pill px-3 py-2">
                                        <i className="bi bi-check-circle-fill me-1" />
                                        {event.status_firmas || 'Cotización Firmada'}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Información del cliente, direcciones y horarios */}
                    <div className="row g-3 my-4">
                        <div className="col-md-6">
                            <div className="slm-info-box">
                                <div className="slm-info-title">
                                    <i className="bi bi-person-badge me-1" />
                                    Cliente y Direcciones
                                </div>
                                <p className="fw-bold text-dark mb-1">
                                    {clientDisplayName}
                                </p>
                                {event.empresa_nombre &&
                                    event.cliente_nombre && (
                                        <p className="text-secondary small mb-1">
                                            {event.empresa_nombre}
                                        </p>
                                    )}
                                <p className="small text-secondary mb-1">
                                    <strong>Teléfono:</strong>{' '}
                                    {event.cliente_telefono || 'N/A'}
                                </p>
                                {event.cliente_email && (
                                    <p className="small text-secondary mb-2">
                                        <strong>Correo:</strong>{' '}
                                        {event.cliente_email}
                                    </p>
                                )}
                                <hr className="my-2" />
                                <p className="small text-secondary mb-1">
                                    <strong className="text-dark">
                                        Dirección de entrega:
                                    </strong>{' '}
                                    {event.domicilio_entrega || 'Por confirmar'}
                                </p>
                                <p className="small text-secondary mb-0">
                                    <strong className="text-dark">
                                        Dirección de recolección:
                                    </strong>{' '}
                                    {event.domicilio_recoleccion ||
                                        event.domicilio_entrega ||
                                        'Por confirmar'}
                                </p>
                            </div>
                        </div>

                        <div className="col-md-6">
                            <div className="slm-info-box">
                                <div className="slm-info-title">
                                    <i className="bi bi-calendar-event me-1" />
                                    Fechas y Horarios
                                </div>
                                <div className="mb-2 small">
                                    <span className="d-block fw-semibold text-dark">
                                        Fecha del Evento:
                                    </span>
                                    <span className="text-secondary">
                                        {formatLongSpanishDate(event.fecha_evento)}
                                        {event.hora_evento
                                            ? ` · ${formatTime12h(event.hora_evento)}`
                                            : ''}
                                    </span>
                                </div>
                                <div className="mb-2 small">
                                    <span className="d-block fw-semibold text-dark">
                                        Fecha de Entrega:
                                    </span>
                                    <span className="text-secondary">
                                        {formatScheduleText(
                                            event.fecha_entrega,
                                            event.hora_entrega,
                                            event.hora_entrega_fin,
                                            event.tipo_horario_entrega
                                        )}
                                    </span>
                                </div>
                                <div className="mb-2 small">
                                    <span className="d-block fw-semibold text-dark">
                                        Fecha de Recolección:
                                    </span>
                                    <span className="text-secondary">
                                        {formatScheduleText(
                                            event.fecha_recoleccion,
                                            event.hora_recoleccion,
                                            event.hora_recoleccion_fin,
                                            event.tipo_horario_recoleccion
                                        )}
                                    </span>
                                </div>
                                <hr className="my-2" />
                                <div className="small">
                                    <span className="fw-semibold text-dark">
                                        Table Solver:
                                    </span>{' '}
                                    <span className="text-secondary">
                                        {event.solver_nombre || 'Equipo Sobre La Mesa'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Tabla de artículos */}
                    <div className="slm-table-wrapper mb-4">
                        <div className="table-responsive">
                            <table className="table slm-table-premium table-hover align-middle">
                                <thead>
                                    <tr>
                                        <th style={{ width: '50px' }}>#</th>
                                        <th style={{ width: '96px' }}>Imagen</th>
                                        <th>Descripción</th>
                                        <th
                                            className="text-center"
                                            style={{ width: '80px' }}
                                        >
                                            Cant.
                                        </th>
                                        <th
                                            className="text-end"
                                            style={{ width: '125px' }}
                                        >
                                            Precio Unit.
                                        </th>
                                        <th
                                            className="text-center"
                                            style={{ width: '70px' }}
                                        >
                                            Días
                                        </th>
                                        {totals.has_item_discounts && (
                                            <th
                                                className="text-center"
                                                style={{ width: '85px' }}
                                            >
                                                Desc.
                                            </th>
                                        )}
                                        <th
                                            className="text-end"
                                            style={{ width: '130px' }}
                                        >
                                            Subtotal
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={colCount}
                                                className="text-center text-muted py-4"
                                            >
                                                No hay artículos registrados en esta
                                                cotización.
                                            </td>
                                        </tr>
                                    ) : (
                                        items.map((item, idx) => {
                                            if (item.tipo === 3) {
                                                return (
                                                    <tr
                                                        key={`sec-${idx}`}
                                                        className="slm-row-section"
                                                    >
                                                        <td colSpan={colCount}>
                                                            {item.content_seccion}
                                                        </td>
                                                    </tr>
                                                );
                                            }
                                            if (item.tipo === 2) {
                                                return (
                                                    <tr
                                                        key={`note-${idx}`}
                                                        className="slm-row-note"
                                                    >
                                                        <td colSpan={colCount}>
                                                            {item.content_seccion}
                                                        </td>
                                                    </tr>
                                                );
                                            }

                                            itemIndex += 1;
                                            const imgUrl = getProductImageUrl(
                                                item.imagen
                                            );
                                            const showMedidas =
                                                item.medidas &&
                                                item.medidas !== '0' &&
                                                item.medidas !== 'N/A';

                                            return (
                                                <tr
                                                    key={`prod-${item.id || idx}`}
                                                >
                                                    <td className="text-secondary small">
                                                        {itemIndex}
                                                    </td>
                                                    <td>
                                                        <img
                                                            src={imgUrl}
                                                            alt={item.producto || 'Producto'}
                                                            loading="lazy"
                                                            className="slm-product-thumb"
                                                            onClick={() =>
                                                                setLightboxItem({
                                                                    src: imgUrl,
                                                                    title: item.producto,
                                                                    medidas: showMedidas
                                                                        ? item.medidas
                                                                        : null,
                                                                })
                                                            }
                                                            onError={(e) => {
                                                                e.currentTarget.onerror =
                                                                    null;
                                                                e.currentTarget.src =
                                                                    'https://sobre-la-mesa.com/images/productos/default.png';
                                                            }}
                                                        />
                                                        {Number(
                                                            item.precio_reposicion
                                                        ) > 0 && (
                                                            <div
                                                                className="text-muted mt-1"
                                                                style={{
                                                                    fontSize:
                                                                        '0.7rem',
                                                                }}
                                                            >
                                                                Rep:{' '}
                                                                {formatCurrency(
                                                                    item.precio_reposicion
                                                                )}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <div className="fw-semibold text-dark">
                                                            {item.producto}
                                                        </div>
                                                        {showMedidas && (
                                                            <div
                                                                className="text-muted mt-1"
                                                                style={{
                                                                    fontSize:
                                                                        '0.78rem',
                                                                }}
                                                            >
                                                                <strong>
                                                                    Medidas:
                                                                </strong>{' '}
                                                                {item.medidas}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="text-center fw-semibold text-dark">
                                                        {item.cantidad}
                                                    </td>
                                                    <td className="text-end">
                                                        {Number(item.descuento) >
                                                        0 ? (
                                                            <>
                                                                <div className="text-decoration-line-through text-muted small">
                                                                    {formatCurrency(
                                                                        item.precio_renta
                                                                    )}
                                                                </div>
                                                                <div className="fw-semibold text-dark">
                                                                    {formatCurrency(
                                                                        item.precio_unitario_final
                                                                    )}
                                                                </div>
                                                            </>
                                                        ) : (
                                                            <span className="text-dark">
                                                                {formatCurrency(
                                                                    item.precio_renta
                                                                )}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="text-center text-secondary">
                                                        {item.dias}
                                                    </td>
                                                    {totals.has_item_discounts && (
                                                        <td className="text-center text-danger fw-semibold">
                                                            {Number(
                                                                item.descuento
                                                            ) > 0
                                                                ? `${item.descuento}%`
                                                                : '-'}
                                                        </td>
                                                    )}
                                                    <td className="text-end fw-bold text-dark">
                                                        {formatCurrency(
                                                            item.subtotal
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Resumen financiero */}
                    <div className="row justify-content-end mb-4">
                        <div className="col-md-6 col-lg-5">
                            <div className="slm-bg-brand-light rounded-4 p-4">
                                <h5 className="fw-bold text-dark mb-3">
                                    Resumen de Totales
                                </h5>
                                <div className="d-flex justify-content-between mb-2">
                                    <span className="text-muted">
                                        Total con IVA
                                    </span>
                                    <span className="fw-semibold text-dark">
                                        {formatCurrency(totals.subtotal)}
                                    </span>
                                </div>
                                <div className="d-flex justify-content-between mb-2">
                                    <span className="text-muted">
                                        IVA Desglosado (16%)
                                    </span>
                                    <span className="fw-semibold text-dark">
                                        {formatCurrency(totals.iva)}
                                    </span>
                                </div>
                                {totals.descuento_porcentaje > 0 && (
                                    <div className="d-flex justify-content-between mb-2 text-danger">
                                        <span>
                                            Descuento (
                                            {totals.descuento_porcentaje}%)
                                        </span>
                                        <span>
                                            -{' '}
                                            {formatCurrency(
                                                totals.descuento_aplicado
                                            )}
                                        </span>
                                    </div>
                                )}
                                {totals.lavado_total > 0 && (
                                    <div className="d-flex justify-content-between mb-2">
                                        <span className="text-muted">
                                            Lavado y Desinfección
                                        </span>
                                        <span className="fw-semibold text-dark">
                                            {formatCurrency(totals.lavado_total)}
                                        </span>
                                    </div>
                                )}
                                {totals.deposito_enabled && (
                                    <div className="d-flex justify-content-between mb-2">
                                        <span className="text-muted">
                                            Depósito en Garantía (35%)
                                        </span>
                                        <span className="fw-semibold text-dark">
                                            {formatCurrency(totals.deposito)}
                                        </span>
                                    </div>
                                )}
                                <hr className="my-3" />
                                <div className="d-flex justify-content-between align-items-center">
                                    <span className="h6 fw-bold text-dark mb-0">
                                        Total
                                    </span>
                                    <span className="h4 fw-bold slm-brand-accent mb-0">
                                        {formatCurrency(totals.total)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Vista previa de firma registrada (si ya fue firmada) */}
                    {event.is_quote_signed && (
                        <div className="slm-signature-card mb-4">
                            <div className="text-center py-2">
                                <div className="slm-signed-preview mb-2">
                                    {signatureImgUrl && (
                                        <img
                                            src={signatureImgUrl}
                                            alt="Firma del cliente"
                                        />
                                    )}
                                    <div className="border-top w-100 mt-2 pt-2 text-center">
                                        <div className="fw-bold text-dark small">
                                            {clientDisplayName}
                                        </div>
                                        <div className="text-success small">
                                            <i className="bi bi-check-circle-fill me-1" />
                                            {event.status_firmas || 'Cotización Firmada'}
                                        </div>
                                    </div>
                                </div>
                                <p className="text-muted small mb-0">
                                    Cotización #{event.folio} aceptada conforme a las políticas de Sobre La Mesa.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Barra inferior de acciones (idéntica al diseño legacy) */}
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pt-3 border-top slm-no-print">
                        <a
                            href={pdfUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-outline-secondary px-3 py-2 d-inline-flex align-items-center gap-2"
                            style={{ borderRadius: '8px', fontSize: '0.88rem' }}
                        >
                            <i className="bi bi-printer" />
                            <span>Imprimir / Generar PDF</span>
                        </a>

                        <div className="d-flex align-items-center gap-2">
                            <button
                                type="button"
                                className="btn btn-light border px-3 py-2 d-inline-flex align-items-center gap-2"
                                style={{ borderRadius: '8px', fontSize: '0.88rem' }}
                                onClick={() => setPoliciesOpen(true)}
                            >
                                <i className="bi bi-file-earmark-text" />
                                <span>Ver Políticas</span>
                            </button>
                            <button
                                type="button"
                                className="btn px-4 py-2 text-white fw-semibold d-inline-flex align-items-center gap-2"
                                style={{
                                    backgroundColor: '#5f5a3f',
                                    borderColor: '#5f5a3f',
                                    borderRadius: '8px',
                                    fontSize: '0.88rem',
                                }}
                                onClick={() => setPoliciesOpen(true)}
                            >
                                <i className="bi bi-pen" />
                                <span>{event.is_quote_signed ? 'Volver a Firmar' : 'Firmar Cotización'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal Paso 1: Políticas de Servicio (idéntico a la captura) */}
            {policiesOpen && (
                <div
                    className="modal fade show d-block slm-no-print"
                    tabIndex="-1"
                    role="dialog"
                    aria-modal="true"
                    style={{ backgroundColor: 'rgba(15, 23, 42, 0.58)', zIndex: 1060 }}
                    onClick={(e) => {
                        if (e.target === e.currentTarget) setPoliciesOpen(false);
                    }}
                >
                    <div
                        className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"
                        style={{ maxWidth: '720px' }}
                    >
                        <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '14px' }}>
                            <div className="modal-header border-bottom px-4 py-3">
                                <h6 className="modal-title fw-bold mb-0 d-flex align-items-center gap-2 text-dark">
                                    <i
                                        className="bi bi-file-earmark-text-fill"
                                        style={{ color: '#9a8f5d', fontSize: '1.1rem' }}
                                    />
                                    <span>Políticas de Servicio</span>
                                </h6>
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Cerrar políticas"
                                    onClick={() => setPoliciesOpen(false)}
                                />
                            </div>

                            <div
                                className="modal-body px-4 py-3 text-dark"
                                style={{ maxHeight: '60vh', overflowY: 'auto', fontSize: '0.84rem', lineHeight: 1.55 }}
                            >
                                {policies && policies.length > 0 ? (
                                    policies.map((item) => {
                                        if (item.type_politicas === 'Titulo') {
                                            return (
                                                <h5 key={item.id} className="fw-bold text-center text-uppercase mb-3">
                                                    {item.politicas}
                                                </h5>
                                            );
                                        }
                                        if (item.type_politicas === 'Subtitulo') {
                                            return (
                                                <h6 key={item.id} className="fw-bold text-uppercase mt-3 mb-2">
                                                    {item.politicas}
                                                </h6>
                                            );
                                        }
                                        return (
                                            <div
                                                key={item.id}
                                                dangerouslySetInnerHTML={{
                                                    __html: item.politicas,
                                                }}
                                            />
                                        );
                                    })
                                ) : (
                                    <p className="text-muted mb-0">
                                        Consulta las políticas completas en la sección oficial de Sobre La Mesa.
                                    </p>
                                )}
                            </div>

                            <div className="modal-footer border-top px-4 py-3 d-block">
                                <div className="form-check mb-3">
                                    <input
                                        className="form-check-input"
                                        type="checkbox"
                                        id="modalAcceptPoliticas"
                                        checked={acceptPoliticas}
                                        onChange={(e) => setAcceptPoliticas(e.target.checked)}
                                    />
                                    <label
                                        className="form-check-label fw-semibold text-dark small"
                                        htmlFor="modalAcceptPoliticas"
                                    >
                                        He leído y acepto las Políticas de Servicio
                                    </label>
                                </div>
                                <div className="d-flex justify-content-end gap-2">
                                    <button
                                        type="button"
                                        className="btn btn-light border px-3 py-2 small fw-semibold"
                                        style={{ borderRadius: '8px' }}
                                        onClick={() => setPoliciesOpen(false)}
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="button"
                                        className="btn px-4 py-2 small fw-semibold text-white d-inline-flex align-items-center gap-2"
                                        style={{
                                            backgroundColor: acceptPoliticas ? '#5f5a3f' : '#c5c2b2',
                                            borderColor: acceptPoliticas ? '#5f5a3f' : '#c5c2b2',
                                            borderRadius: '8px',
                                        }}
                                        disabled={!acceptPoliticas}
                                        onClick={() => {
                                            setPoliciesOpen(false);
                                            setSignatureModalOpen(true);
                                        }}
                                    >
                                        <span>Aceptar y Continuar a Firmar</span>
                                        <i className="bi bi-arrow-right" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Paso 2: Canvas de Firma */}
            {signatureModalOpen && (
                <div
                    className="modal fade show d-block slm-no-print"
                    tabIndex="-1"
                    role="dialog"
                    aria-modal="true"
                    style={{ backgroundColor: 'rgba(15, 23, 42, 0.58)', zIndex: 1065 }}
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !submitting) setSignatureModalOpen(false);
                    }}
                >
                    <div
                        className="modal-dialog modal-lg modal-dialog-centered"
                        style={{ maxWidth: '640px' }}
                    >
                        <form
                            onSubmit={handleSignSubmit}
                            className="modal-content border-0 shadow-lg"
                            style={{ borderRadius: '14px' }}
                        >
                            <div className="modal-header border-bottom px-4 py-3">
                                <h6 className="modal-title fw-bold mb-0 d-flex align-items-center gap-2 text-dark">
                                    <i className="bi bi-pen-fill" style={{ color: '#9a8f5d' }} />
                                    <span>Firmar Cotización #{event.folio}</span>
                                </h6>
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Cerrar firma"
                                    disabled={submitting}
                                    onClick={() => setSignatureModalOpen(false)}
                                />
                            </div>

                            <div className="modal-body px-4 py-3">
                                <p className="small text-muted mb-3">
                                    Dibuja tu firma dentro del recuadro para confirmar y aceptar la cotización.
                                </p>

                                <div className="mb-3">
                                    <SignaturePadCanvas
                                        ref={signaturePadRef}
                                        disabled={submitting}
                                        onChange={(empty) => setSignatureEmpty(empty)}
                                    />
                                </div>

                                <div className="form-check">
                                    <input
                                        className="form-check-input"
                                        type="checkbox"
                                        id="modalCorrectDatos"
                                        checked={correctDatos}
                                        onChange={(e) => setCorrectDatos(e.target.checked)}
                                    />
                                    <label
                                        className="form-check-label small text-dark"
                                        htmlFor="modalCorrectDatos"
                                    >
                                        Confirmo que mis datos son correctos (fechas, horarios, direcciones y artículos).
                                    </label>
                                </div>
                            </div>

                            <div className="modal-footer border-top px-4 py-3 d-flex justify-content-between">
                                <button
                                    type="button"
                                    className="btn btn-link text-decoration-none text-secondary small px-0"
                                    disabled={submitting}
                                    onClick={() => {
                                        setSignatureModalOpen(false);
                                        setPoliciesOpen(true);
                                    }}
                                >
                                    <i className="bi bi-arrow-left me-1" />
                                    Volver a Políticas
                                </button>
                                <div className="d-flex gap-2">
                                    <button
                                        type="button"
                                        className="btn btn-light border px-3 py-2 small fw-semibold"
                                        style={{ borderRadius: '8px' }}
                                        disabled={submitting}
                                        onClick={() => setSignatureModalOpen(false)}
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn px-4 py-2 small fw-semibold text-white d-inline-flex align-items-center gap-2"
                                        style={{
                                            backgroundColor: '#5f5a3f',
                                            borderColor: '#5f5a3f',
                                            borderRadius: '8px',
                                        }}
                                        disabled={submitting || !correctDatos || !acceptPoliticas || signatureEmpty}
                                    >
                                        {submitting ? (
                                            <>
                                                <span className="spinner-border spinner-border-sm" />
                                                <span>Guardando firma...</span>
                                            </>
                                        ) : (
                                            <>
                                                <i className="bi bi-check2-circle" />
                                                <span>Confirmar y Firmar</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Lightbox de producto */}
            {lightboxItem && (
                <div
                    className="slm-lightbox-backdrop slm-no-print"
                    onClick={() => setLightboxItem(null)}
                    role="dialog"
                    aria-modal="true"
                >
                    <div
                        className="slm-lightbox-content"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="d-flex justify-content-between align-items-center mb-2">
                            <strong className="text-dark">
                                {lightboxItem.title}
                            </strong>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Cerrar imagen"
                                onClick={() => setLightboxItem(null)}
                            />
                        </div>
                        <img
                            src={lightboxItem.src}
                            alt={lightboxItem.title || 'Producto'}
                        />
                        {lightboxItem.medidas && (
                            <p className="small text-muted mt-2 mb-0">
                                Medidas: {lightboxItem.medidas}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default PublicQuotePage;
