import React, { useState } from 'react';
import {
    getIncomeEvidenceUrl,
    isPdfEvidence,
} from '../services/income.service';

export default function EvidencePreviewModal({ item, onClose }) {
    const [imgError, setImgError] = useState(false);

    if (!item) return null;

    const evidenceUrl = getIncomeEvidenceUrl(item);
    const isPdf = isPdfEvidence(item.comprobante);

    return (
        <div
            className="inc-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={onClose}
        >
            <div
                className="inc-modal-dialog lg"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="inc-modal-header">
                    <h5 className="inc-modal-title">
                        <i className="bi bi-file-earmark-image text-primary"></i>
                        Comprobante — Folio 00{item.id} (Evento #00{item.evento_id})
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

                <div className="inc-modal-body">
                    {!evidenceUrl ? (
                        <div className="text-center py-5 text-muted">
                            <i className="bi bi-image fs-1 d-block mb-2 opacity-50"></i>
                            Este ingreso no tiene comprobante adjunto.
                        </div>
                    ) : isPdf ? (
                        <div className="text-center py-4">
                            <i className="bi bi-file-earmark-pdf text-danger" style={{ fontSize: '3.5rem' }}></i>
                            <p className="mt-3 mb-3 fw-semibold">
                                Archivo PDF: {item.comprobante}
                            </p>
                            <a
                                href={evidenceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-primary rounded-pill px-4"
                            >
                                <i className="bi bi-box-arrow-up-right me-2"></i>
                                Abrir PDF en nueva pestaña
                            </a>
                        </div>
                    ) : (
                        <div className="inc-preview-img-wrap">
                            {imgError ? (
                                <div className="text-center py-4 text-muted">
                                    <i className="bi bi-exclamation-triangle fs-2 d-block mb-2"></i>
                                    No se pudo cargar la imagen del comprobante ({item.comprobante}).
                                </div>
                            ) : (
                                <img
                                    src={evidenceUrl}
                                    alt={`Comprobante folio 00${item.id}`}
                                    onError={() => setImgError(true)}
                                />
                            )}
                        </div>
                    )}
                </div>

                <div className="inc-modal-footer">
                    {evidenceUrl && (
                        <a
                            href={evidenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-outline-primary rounded-pill px-3 btn-sm"
                        >
                            <i className="bi bi-box-arrow-up-right me-1"></i>
                            Abrir original
                        </a>
                    )}
                    <button
                        type="button"
                        className="btn btn-secondary rounded-pill px-4 btn-sm"
                        onClick={onClose}
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}
