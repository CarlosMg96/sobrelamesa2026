import React, { useCallback, useEffect, useState } from 'react';
import { getPublicPolicies } from '../services/public.service';
import '../styles/public.css';

const PublicPoliciesPage = () => {
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [policies, setPolicies] = useState([]);

    const fetchPolicies = useCallback(async () => {
        setLoading(true);
        setErrorMessage('');
        try {
            const response = await getPublicPolicies();
            if (response?.status === 200 && Array.isArray(response?.data)) {
                setPolicies(response.data);
            } else {
                setErrorMessage(
                    response?.message || 'Error al cargar las políticas.'
                );
            }
        } catch (err) {
            setErrorMessage(
                err?.response?.data?.message ||
                    'Error de conexión al obtener las políticas.'
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        document.title = 'Sobre La Mesa | Políticas de Servicio';
        fetchPolicies();
    }, [fetchPolicies]);

    const todayFormatted = new Intl.DateTimeFormat('es-MX', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(new Date());

    return (
        <div className="slm-public-page">
            <div className="slm-public-container slm-public-container--narrow">
                {/* Encabezado */}
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 pb-3 mb-4 border-bottom slm-no-print">
                    <div className="d-flex align-items-center gap-3">
                        <img
                            src="/logos/icono_logo_04.png"
                            alt="Sobre La Mesa"
                            className="slm-public-logo"
                            style={{ maxHeight: '68px' }}
                            onError={(e) => {
                                e.currentTarget.src = '/logos/logo_04.png';
                            }}
                        />
                        <div>
                            <h1 className="h3 fw-bold text-dark mb-1">
                                Políticas de Servicio
                            </h1>
                            <div className="small text-muted d-flex flex-wrap gap-3">
                                <span>
                                    <i className="bi bi-file-earmark-check me-1" />
                                    Documento Oficial — Sobre La Mesa
                                </span>
                                <span>
                                    <i className="bi bi-clock me-1" />
                                    Actualizado: {todayFormatted}
                                </span>
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm px-3 py-2"
                        onClick={() => window.print()}
                    >
                        <i className="bi bi-printer me-2" />
                        Imprimir documento
                    </button>
                </div>

                {/* Cuerpo del documento */}
                <div className="slm-public-card">
                    {loading ? (
                        <div className="text-center py-5">
                            <div
                                className="spinner-border slm-brand-accent"
                                role="status"
                            >
                                <span className="visually-hidden">
                                    Cargando...
                                </span>
                            </div>
                            <p className="text-muted mt-3 mb-0">
                                Obteniendo políticas actualizadas...
                            </p>
                        </div>
                    ) : errorMessage ? (
                        <div className="text-center py-5">
                            <p className="text-danger mb-3">{errorMessage}</p>
                            <button
                                type="button"
                                className="btn slm-btn-brand btn-sm px-4"
                                onClick={fetchPolicies}
                            >
                                <i className="bi bi-arrow-clockwise me-1" />
                                Reintentar
                            </button>
                        </div>
                    ) : policies.length === 0 ? (
                        <div className="text-center py-5 text-muted">
                            No hay políticas publicadas en este momento.
                        </div>
                    ) : (
                        <div className="slm-policies-body">
                            {policies.map((item) => {
                                const type = String(item.type_politicas || '');
                                if (type === 'Titulo') {
                                    return (
                                        <h1 key={item.id}>{item.politicas}</h1>
                                    );
                                }
                                if (type === 'Subtitulo') {
                                    return (
                                        <h2 key={item.id}>{item.politicas}</h2>
                                    );
                                }
                                return (
                                    <div
                                        key={item.id}
                                        className="desc"
                                        dangerouslySetInnerHTML={{
                                            __html: item.politicas,
                                        }}
                                    />
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PublicPoliciesPage;
