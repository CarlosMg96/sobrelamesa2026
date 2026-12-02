import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { showAlert, showToast } from '../../../shared/utils/alerts';
import SignaturePadCanvas from '../components/SignaturePadCanvas';
import {
    formatLongSpanishDate,
    formatScheduleText,
    formatTime12h,
    getLogisticsPdfUrl,
    getProductImageUrl,
    getPublicLogistics,
    getSignatureImageUrl,
    signPublicLogistics,
} from '../services/public.service';
import '../styles/public.css';

const PublicLogisticsPage = () => {
    const { token } = useParams();
    const signaturePadRef = useRef(null);

    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [logisticsData, setLogisticsData] = useState(null);

    const [policiesOpen, setPoliciesOpen] = useState(false);
    const [correctDatos, setCorrectDatos] = useState(false);
    const [acceptPoliticas, setAcceptPoliticas] = useState(false);
    const [signatureEmpty, setSignatureEmpty] = useState(true);
    const [showResignForm, setShowResignForm] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [lightboxItem, setLightboxItem] = useState(null);

    const fetchLogistics = useCallback(async () => {
        if (!token) {
            setErrorMessage('Enlace de orden logística inválido.');
            setLoading(false);
            return;
        }
        setLoading(true);
        setErrorMessage('');
        try {
            const response = await getPublicLogistics(token);
            if (response?.status === 200 && response?.data) {
                setLogisticsData(response.data);
                setCorrectDatos(Boolean(response.data.event?.correct_datos));
                setAcceptPoliticas(
                    Boolean(response.data.event?.accept_politicas)
                );
                setShowResignForm(!response.data.event?.is_logistics_signed);
            } else {
                setErrorMessage(
                    response?.message ||
                        'No se encontró la orden logística solicitada.'
                );
            }
        } catch (err) {
            const serverMsg = err?.response?.data?.message;
            setErrorMessage(
                serverMsg ||
                    'No fue posible cargar la orden logística. Favor de contactar a tu Table Solver.'
            );
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        document.title = 'Sobre La Mesa | Orden Logística';
        fetchLogistics();
    }, [fetchLogistics]);

    const handleSignSubmit = async (e) => {
        e.preventDefault();
        if (!correctDatos || !acceptPoliticas) {
            showToast(
                'Debes confirmar que tus datos son correctos y aceptar las políticas.',
                'warning'
            );
            return;
        }
        if (!signaturePadRef.current || signaturePadRef.current.isEmpty()) {
            showToast(
                'La firma es requerida para confirmar la orden logística.',
                'warning'
            );
            return;
        }

        const signatureBase64 = signaturePadRef.current.toDataURL();
        setSubmitting(true);
        try {
            const res = await signPublicLogistics(token, {
                signatureBase64,
                correct_datos: correctDatos,
                accept_politicas: acceptPoliticas,
            });
            if (res?.status === 200 && res?.data) {
                signaturePadRef.current.clear();
                setSignatureEmpty(true);
                setShowResignForm(false);
                setLogisticsData((prev) =>
                    prev
                        ? {
                              ...prev,
                              event: {
                                  ...prev.event,
                                  firma_logistica: res.data.firma,
                                  firma_logistica_url: res.data.firma_url,
                                  is_logistics_signed: true,
                                  status_firmas: res.data.status_firmas,
                                  accept_politicas: true,
                                  correct_datos: true,
                              },
                          }
                        : prev
                );
                await showAlert({
                    title: '¡Orden Logística Firmada!',
                    text: 'Se ha firmado la orden logística con éxito.',
                    icon: 'success',
                });
            } else {
                showToast(
                    res?.message || 'Error al firmar la orden logística.',
                    'error'
                );
            }
        } catch (err) {
            const msg =
                err?.response?.data?.message ||
                'Ocurrió un error al firmar la orden logística.';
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
                        Cargando orden logística...
                    </p>
                </div>
            </div>
        );
    }

    if (errorMessage || !logisticsData) {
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
                            No encontramos la orden logística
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

    const { event, items, total_piezas: totalPiezas, policies } = logisticsData;
    const clientDisplayName =
        event.cliente_nombre || event.empresa_nombre || 'Cliente';
    const pdfUrl = getLogisticsPdfUrl(event.id);
    const signatureImgUrl = getSignatureImageUrl(event.firma_logistica_url);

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
                                        Orden Logística
                                    </h1>
                                    <p className="text-muted small mb-0">
                                        Sobre la Mesa — Zempoala #388, Col. Narvarte
                                        Oriente, CDMX
                                    </p>
                                    <span className="badge bg-light text-secondary border mt-1">
                                        Total de piezas: {totalPiezas}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="col-md-5 text-md-end">
                            <div className="slm-folio-badge">
                                <i className="bi bi-truck" />
                                Folio de Orden
                            </div>
                            <div className="slm-folio-number">#{event.folio}</div>
                            <div className="d-flex justify-content-md-end flex-wrap gap-2 mt-1">
                                {event.is_logistics_signed ? (
                                    <span className="badge bg-success-subtle text-success border border-success-subtle rounded-pill px-3 py-2">
                                        <i className="bi bi-check-circle-fill me-1" />
                                        Logística Firmada
                                    </span>
                                ) : (
                                    <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle rounded-pill px-3 py-2">
                                        Pendiente de firma
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Cliente, Direcciones y Horarios */}
                    <div className="row g-3 my-4">
                        <div className="col-md-6">
                            <div className="slm-info-box">
                                <div className="slm-info-title">
                                    <i className="bi bi-geo-alt me-1" />
                                    Cliente y Domicilios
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
                                    {event.cliente_telefono || 'Sin teléfono'}
                                </p>
                                {event.cliente_email && (
                                    <p className="small text-secondary mb-2">
                                        <strong>Email:</strong>{' '}
                                        {event.cliente_email}
                                    </p>
                                )}
                                <hr className="my-2" />
                                <p className="small text-secondary mb-1">
                                    <strong className="text-dark">
                                        Domicilio de Entrega:
                                    </strong>{' '}
                                    {event.domicilio_entrega || 'Por confirmar'}
                                </p>
                                <p className="small text-secondary mb-0">
                                    <strong className="text-dark">
                                        Domicilio de Recolección:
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
                                    <i className="bi bi-clock-history me-1" />
                                    Programación Logística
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

                    {/* Tabla de artículos SIN precios (checklist logístico) */}
                    <div className="slm-table-wrapper mb-4">
                        <div className="table-responsive">
                            <table className="table slm-table-premium table-hover align-middle">
                                <thead>
                                    <tr>
                                        <th style={{ width: '50px' }}>#</th>
                                        <th style={{ width: '90px' }}>Imagen</th>
                                        <th>Artículo</th>
                                        <th style={{ width: '150px' }}>
                                            Categoría
                                        </th>
                                        <th
                                            className="text-center"
                                            style={{ width: '90px' }}
                                        >
                                            Cantidad
                                        </th>
                                        <th
                                            className="text-center"
                                            style={{ width: '75px' }}
                                        >
                                            Días
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="text-center text-muted py-4"
                                            >
                                                No hay artículos registrados en esta
                                                orden logística.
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
                                                        <td colSpan={6}>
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
                                                        <td colSpan={6}>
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
                                                    key={`log-prod-${item.id || idx}`}
                                                >
                                                    <td className="text-secondary small">
                                                        {itemIndex}
                                                    </td>
                                                    <td>
                                                        <img
                                                            src={imgUrl}
                                                            alt={
                                                                item.producto ||
                                                                'Artículo'
                                                            }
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
                                                    <td className="small text-secondary">
                                                        {item.categoria || '-'}
                                                    </td>
                                                    <td className="text-center fw-bold text-dark">
                                                        {item.cantidad}
                                                    </td>
                                                    <td className="text-center text-secondary">
                                                        {item.dias}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Barra de acciones */}
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 py-3 border-top border-bottom mb-4 slm-no-print">
                        <div className="d-flex flex-wrap gap-2">
                            <a
                                href={pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-outline-dark btn-sm px-3 py-2"
                            >
                                <i className="bi bi-file-earmark-pdf me-2" />
                                Descargar PDF Logística
                            </a>
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm px-3 py-2"
                                onClick={() => window.print()}
                            >
                                <i className="bi bi-printer me-2" />
                                Imprimir
                            </button>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm px-3 py-2"
                                onClick={() => setPoliciesOpen((v) => !v)}
                            >
                                <i className="bi bi-file-text me-2" />
                                {policiesOpen
                                    ? 'Ocultar Políticas'
                                    : 'Ver Políticas'}
                            </button>
                            <Link
                                to="/web_politicas"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-link btn-sm text-decoration-none slm-brand-accent fw-semibold"
                            >
                                Políticas en nueva pestaña{' '}
                                <i className="bi bi-box-arrow-up-right ms-1" />
                            </Link>
                        </div>
                    </div>

                    {/* Acordeón de políticas */}
                    {policiesOpen && (
                        <div className="border rounded-4 p-4 mb-4 bg-light-subtle slm-no-print">
                            <div className="d-flex justify-content-between align-items-center mb-3">
                                <h5 className="fw-bold text-dark mb-0">
                                    Políticas de Servicio
                                </h5>
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Cerrar políticas"
                                    onClick={() => setPoliciesOpen(false)}
                                />
                            </div>
                            <div className="slm-policies-body">
                                {policies && policies.length > 0 ? (
                                    policies.map((item) => {
                                        if (item.type_politicas === 'Titulo') {
                                            return (
                                                <h1 key={item.id}>
                                                    {item.politicas}
                                                </h1>
                                            );
                                        }
                                        if (item.type_politicas === 'Subtitulo') {
                                            return (
                                                <h2 key={item.id}>
                                                    {item.politicas}
                                                </h2>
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
                                        Consulta las políticas vigentes de Sobre La
                                        Mesa.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Firma de Orden Logística */}
                    <div className="slm-signature-card">
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                            <h5 className="fw-bold text-dark mb-0">
                                <i className="bi bi-clipboard-check me-2 slm-brand-accent" />
                                Confirmación y Firma de Orden Logística
                            </h5>
                            {event.is_logistics_signed && !showResignForm && (
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary btn-sm slm-no-print"
                                    onClick={() => setShowResignForm(true)}
                                >
                                    <i className="bi bi-arrow-repeat me-1" />
                                    Volver a firmar
                                </button>
                            )}
                        </div>

                        {event.is_logistics_signed && !showResignForm ? (
                            <div className="text-center py-3">
                                <div className="slm-signed-preview mb-3">
                                    {signatureImgUrl && (
                                        <img
                                            src={signatureImgUrl}
                                            alt="Firma logística del cliente"
                                        />
                                    )}
                                    <div className="border-top w-100 mt-2 pt-2 text-center">
                                        <div className="fw-bold text-dark small">
                                            {clientDisplayName}
                                        </div>
                                        <div className="text-success small">
                                            <i className="bi bi-check-circle-fill me-1" />
                                            Orden Logística Firmada
                                        </div>
                                    </div>
                                </div>
                                <p className="text-muted small mb-0">
                                    Recibo y conformidad registrados para el folio #
                                    {event.folio}.
                                </p>
                            </div>
                        ) : (
                            <form
                                onSubmit={handleSignSubmit}
                                className="slm-no-print"
                            >
                                <div className="mb-3">
                                    <div className="form-check mb-2">
                                        <input
                                            className="form-check-input"
                                            type="checkbox"
                                            id="logisticsCorrectDatos"
                                            checked={correctDatos}
                                            onChange={(e) =>
                                                setCorrectDatos(e.target.checked)
                                            }
                                        />
                                        <label
                                            className="form-check-label text-dark"
                                            htmlFor="logisticsCorrectDatos"
                                        >
                                            Confirmo que mis datos son correctos
                                            (fechas, horarios, domicilios y listado
                                            de equipo).
                                        </label>
                                    </div>
                                    <div className="form-check">
                                        <input
                                            className="form-check-input"
                                            type="checkbox"
                                            id="logisticsAcceptPoliticas"
                                            checked={acceptPoliticas}
                                            onChange={(e) =>
                                                setAcceptPoliticas(
                                                    e.target.checked
                                                )
                                            }
                                        />
                                        <label
                                            className="form-check-label text-dark"
                                            htmlFor="logisticsAcceptPoliticas"
                                        >
                                            Acepto las{' '}
                                            <button
                                                type="button"
                                                className="btn btn-link p-0 align-baseline slm-brand-accent fw-semibold"
                                                onClick={() =>
                                                    setPoliciesOpen(true)
                                                }
                                            >
                                                políticas de Sobre La Mesa
                                            </button>
                                            .
                                        </label>
                                    </div>
                                </div>

                                <div className="mb-3">
                                    <SignaturePadCanvas
                                        ref={signaturePadRef}
                                        disabled={submitting}
                                        onChange={(empty) =>
                                            setSignatureEmpty(empty)
                                        }
                                    />
                                </div>

                                <div className="d-flex justify-content-end gap-2">
                                    {event.is_logistics_signed && (
                                        <button
                                            type="button"
                                            className="btn btn-light"
                                            onClick={() =>
                                                setShowResignForm(false)
                                            }
                                            disabled={submitting}
                                        >
                                            Cancelar
                                        </button>
                                    )}
                                    <button
                                        type="submit"
                                        className="btn slm-btn-brand px-4 py-2"
                                        disabled={
                                            submitting ||
                                            !correctDatos ||
                                            !acceptPoliticas ||
                                            signatureEmpty
                                        }
                                    >
                                        {submitting ? (
                                            <>
                                                <span className="spinner-border spinner-border-sm me-2" />
                                                Guardando firma...
                                            </>
                                        ) : (
                                            <>
                                                <i className="bi bi-check2-circle me-2" />
                                                Firmar Orden Logística
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            </div>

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
                            alt={lightboxItem.title || 'Artículo'}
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

export default PublicLogisticsPage;
