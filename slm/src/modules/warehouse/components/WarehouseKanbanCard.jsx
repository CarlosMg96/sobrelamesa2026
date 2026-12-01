import React from 'react';
import { openEventPdfById } from '../../events/utils/quotePdfTemplate';
import { WAREHOUSE_COLUMNS } from '../services/warehouse.service';

export default function WarehouseKanbanCard({
    event,
    onDragStart,
    onMoveColumn,
    onOpenDetail,
    onOpenSignature,
    onOpenComments,
    onCompleteEvent,
}) {
    const clientDisplay = event.empresa && event.empresa !== 'PARTICULAR'
        ? `${event.empresa} · ${event.cliente}`
        : event.cliente;

    const isSigned = Boolean(event.firmaRemision);
    const canQuickComplete = event.statusRecibido !== 1 && event.statusRecibido !== 2;

    return (
        <div
            className={`wh-card status-${event.column}`}
            draggable
            onDragStart={(e) => onDragStart(e, event)}
        >
            <div className="wh-card-top">
                <span className="wh-folio">#{event.folio}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    {isSigned && (
                        <span
                            className="wh-badge recibido"
                            title={event.statusFirmas || 'Remisión Firmada'}
                        >
                            <i className="bi bi-pen-fill" /> Firmada
                        </span>
                    )}
                    <span className={`wh-badge ${event.column}`}>
                        {event.columnLabel}
                    </span>
                </div>
            </div>

            <div className="wh-card-title">{event.evento || 'Evento'}</div>

            <div className="wh-card-meta">
                <i className="bi bi-person" />
                <span>{clientDisplay}</span>
            </div>

            {event.fechaEntrega && event.fechaEntrega !== '0000-00-00' && (
                <div className="wh-card-meta">
                    <i className="bi bi-truck" />
                    <span>
                        Entrega: <strong>{event.fechaEntrega}</strong>
                        {event.horaEntrega ? ` (${event.horaEntrega.slice(0, 5)})` : ''}
                    </span>
                </div>
            )}

            {event.fechaRecoleccion && event.fechaRecoleccion !== '0000-00-00' && (
                <div className="wh-card-meta">
                    <i className="bi bi-calendar-check" />
                    <span>
                        Recolección: <strong>{event.fechaRecoleccion}</strong>
                        {event.horaRecoleccion ? ` (${event.horaRecoleccion.slice(0, 5)})` : ''}
                    </span>
                </div>
            )}

            {event.domicilioEntrega && (
                <div className="wh-card-meta" title={event.domicilioEntrega}>
                    <i className="bi bi-geo-alt" />
                    <span
                        style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 1,
                            WebkitBoxOrient: 'vertical',
                        }}
                    >
                        {event.domicilioEntrega}
                    </span>
                </div>
            )}

            {event.totalCantidad > 0 && (
                <div className="wh-card-meta">
                    <i className="bi bi-boxes" />
                    <span>
                        Recibido: <strong>{event.totalRecibida}</strong> / {event.totalCantidad} pzas ({event.totalItems} ítems)
                    </span>
                </div>
            )}

            {event.ultimoComentario && (
                <div className="wh-card-comment" title={event.ultimoComentario}>
                    <i className="bi bi-chat-left-text" style={{ marginTop: 2 }} />
                    <span
                        style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                        }}
                    >
                        {event.ultimoComentario}
                    </span>
                </div>
            )}

            <div className="wh-card-actions">
                <div className="wh-icon-group">
                    <button
                        type="button"
                        className="wh-icon-btn"
                        title="Checklist / Recibir productos"
                        onClick={() => onOpenDetail(event.id)}
                    >
                        <i className="bi bi-box-seam" />
                    </button>

                    {event.statusRecibido !== 2 && (
                        <button
                            type="button"
                            className={`wh-icon-btn ${isSigned ? 'signed' : ''}`}
                            title={isSigned ? 'Ver / Volver a firmar remisión' : 'Firmar remisión'}
                            onClick={() => onOpenSignature(event)}
                        >
                            <i className="bi bi-pen" />
                        </button>
                    )}

                    <button
                        type="button"
                        className="wh-icon-btn warning"
                        title="Comentarios internos"
                        onClick={() => onOpenComments(event)}
                    >
                        <i className="bi bi-chat-left-text" />
                    </button>

                    {canQuickComplete && (
                        <button
                            type="button"
                            className="wh-icon-btn success"
                            title="Completar devolución (100%)"
                            onClick={() => onCompleteEvent(event)}
                        >
                            <i className="bi bi-check-lg" />
                        </button>
                    )}

                    <button
                        type="button"
                        className="wh-icon-btn"
                        title="PDF Logística"
                        onClick={() => openEventPdfById(event.id, 'logistica')}
                    >
                        <i className="bi bi-file-earmark-spreadsheet" />
                    </button>

                    <button
                        type="button"
                        className="wh-icon-btn"
                        title="PDF Remisión"
                        onClick={() => openEventPdfById(event.id, 'remision')}
                    >
                        <i className="bi bi-file-earmark-pdf" />
                    </button>
                </div>

                <select
                    className="wh-move-select"
                    aria-label="Mover evento a columna"
                    value={event.column}
                    onChange={(e) => {
                        const target = e.target.value;
                        if (target && target !== event.column) {
                            onMoveColumn(event, target);
                        }
                    }}
                >
                    {WAREHOUSE_COLUMNS.map((col) => (
                        <option key={col.key} value={col.key}>
                            {col.shortLabel}
                        </option>
                    ))}
                </select>
            </div>
        </div>
    );
}
