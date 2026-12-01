import React, { useEffect, useRef, useState } from 'react';
import { showToast } from '../../../shared/utils/alerts';
import { openEventPdfById } from '../../events/utils/quotePdfTemplate';
import {
    fetchSignatureBlobUrlService,
    saveRemissionSignatureService,
} from '../services/warehouse.service';

export default function RemissionSignatureModal({ event, onClose, onSaved }) {
    const canvasRef = useRef(null);
    const drawingRef = useRef(false);
    const hasStrokesRef = useRef(false);

    const [isEmpty, setIsEmpty] = useState(true);
    const [saving, setSaving] = useState(false);
    const [existingUrl, setExistingUrl] = useState(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const resizeCanvas = () => {
            const parent = canvas.parentElement;
            if (!parent) return;
            const dpr = window.devicePixelRatio || 1;
            const width = parent.clientWidth || 520;
            const height = 240;

            canvas.width = width * dpr;
            canvas.height = height * dpr;
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;

            const ctx = canvas.getContext('2d');
            ctx.scale(dpr, dpr);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.lineWidth = 2.4;
            ctx.strokeStyle = '#000080';
        };

        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);
        return () => window.removeEventListener('resize', resizeCanvas);
    }, []);

    useEffect(() => {
        let activeUrl = null;
        if (event?.firmaRemision) {
            fetchSignatureBlobUrlService(event.firmaRemision)
                .then((url) => {
                    activeUrl = url;
                    setExistingUrl(url);
                })
                .catch(() => setExistingUrl(null));
        } else {
            setExistingUrl(null);
        }
        return () => {
            if (activeUrl) URL.revokeObjectURL(activeUrl);
        };
    }, [event?.firmaRemision]);

    const getPointerCoords = (e) => {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        };
    };

    const handlePointerDown = (e) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.setPointerCapture(e.pointerId);
        drawingRef.current = true;
        const ctx = canvas.getContext('2d');
        const { x, y } = getPointerCoords(e);
        ctx.beginPath();
        ctx.moveTo(x, y);
        hasStrokesRef.current = true;
        setIsEmpty(false);
    };

    const handlePointerMove = (e) => {
        if (!drawingRef.current) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const { x, y } = getPointerCoords(e);
        ctx.lineTo(x, y);
        ctx.stroke();
    };

    const handlePointerUp = (e) => {
        if (!drawingRef.current) return;
        drawingRef.current = false;
        const canvas = canvasRef.current;
        if (canvas && canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
        }
    };

    const handleClear = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        hasStrokesRef.current = false;
        setIsEmpty(true);
    };

    const handleSave = async () => {
        if (isEmpty || !hasStrokesRef.current) {
            showToast('Por favor, dibuje la firma antes de guardar', 'warning');
            return;
        }
        const canvas = canvasRef.current;
        if (!canvas || !event?.id) return;

        const dataUrl = canvas.toDataURL('image/png');
        setSaving(true);
        try {
            const res = await saveRemissionSignatureService(event.id, dataUrl);
            showToast(res?.message || 'Firma de remisión guardada con éxito', 'success');
            if (onSaved) onSaved();
            openEventPdfById(event.id, 'remision');
            onClose();
        } catch (err) {
            console.error('Error guardando firma:', err);
            showToast('Error al guardar la firma de remisión', 'error');
        } finally {
            setSaving(false);
        }
    };

    if (!event) return null;

    return (
        <div className="wh-modal-backdrop" onClick={onClose}>
            <div className="wh-modal sm" onClick={(e) => e.stopPropagation()}>
                <div className="wh-modal-header">
                    <h4 className="wh-modal-title">
                        <i className="bi bi-pen text-primary" />
                        Firmar Remisión · Evento #{event.folio || event.id}
                    </h4>
                    <button type="button" className="wh-modal-close" onClick={onClose} aria-label="Cerrar">
                        <i className="bi bi-x-lg" />
                    </button>
                </div>

                <div className="wh-modal-body">
                    <div style={{ marginBottom: '0.75rem', fontSize: '0.84rem', color: 'var(--slm-text-subtitle)' }}>
                        Cliente: <strong style={{ color: 'var(--slm-text-title)' }}>{event.cliente}</strong>
                        {event.empresa ? ` (${event.empresa})` : ''}
                    </div>

                    {existingUrl && (
                        <div style={{ marginBottom: '0.85rem' }}>
                            <div style={{ fontSize: '0.74rem', fontWeight: 700, marginBottom: '0.25rem', color: 'var(--slm-text-subtitle)' }}>
                                FIRMA ACTUAL REGISTRADA:
                            </div>
                            <img src={existingUrl} alt="Firma actual" className="wh-sig-preview" />
                        </div>
                    )}

                    <div className="wh-sig-wrap">
                        <canvas
                            ref={canvasRef}
                            className="wh-sig-canvas"
                            onPointerDown={handlePointerDown}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerLeave={handlePointerUp}
                        />
                        <button
                            type="button"
                            className="wh-btn"
                            style={{ position: 'absolute', top: 8, right: 8, padding: '0.25rem 0.6rem' }}
                            onClick={handleClear}
                        >
                            <i className="bi bi-eraser" /> Limpiar
                        </button>
                    </div>
                    <div style={{ marginTop: '0.4rem', fontSize: '0.78rem', color: 'var(--slm-text-subtitle)' }}>
                        Dibuje la firma con el mouse o dedo en el recuadro blanco. Al guardar se abrirá el PDF de remisión.
                    </div>
                </div>

                <div className="wh-modal-footer">
                    <button
                        type="button"
                        className="wh-btn"
                        onClick={() => openEventPdfById(event.id, 'remision')}
                    >
                        <i className="bi bi-file-earmark-pdf" /> Ver PDF Remisión
                    </button>

                    <div style={{ display: 'flex', gap: '0.45rem' }}>
                        <button type="button" className="wh-btn" onClick={onClose} disabled={saving}>
                            Cancelar
                        </button>
                        <button
                            type="button"
                            className="wh-btn wh-btn-primary"
                            onClick={handleSave}
                            disabled={saving || isEmpty}
                        >
                            <i className="bi bi-check-lg" /> {saving ? 'Guardando...' : 'Guardar Firma'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
