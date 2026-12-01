import React, { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { showToast } from '../../../shared/utils/alerts';
import EventDetailsModal from '../../events/components/EventDetailsModal';
import { openEventPdfById } from '../../events/utils/quotePdfTemplate';
import {
  getClientEventsService,
  getCompanyEventsService,
} from '../services/clientEvents.service';
import ClientSearchAutocomplete from '../components/ClientSearchAutocomplete';
import ClientSummarySection from '../components/ClientSummarySection';
import ClientEventsTable from '../components/ClientEventsTable';
import '../styles/clientEvents.css';

const DEFAULT_FILTERS = {
  status: '',
  dateFrom: '',
  dateTo: '',
  search: '',
  sort: 'id_desc',
};

const formatDateDMY = (dateStr) => {
  if (!dateStr || dateStr === '0000-00-00') return '';
  const only = String(dateStr).split(' ')[0];
  const parts = only.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return only;
};

export default function ClientEventsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userRole = Number(user?.tipo_usuario ?? user?.role ?? 0);
  const canEditQuote = userRole !== 5;

  const [selection, setSelection] = useState(null);
  const [entityInfo, setEntityInfo] = useState(null);
  const [allEvents, setAllEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedEventModal, setSelectedEventModal] = useState(null);

  const fetchEntityEvents = useCallback(async (sel) => {
    setLoading(true);
    setAllEvents([]);
    setEntityInfo(null);
    try {
      const res =
        sel.tipo === 'empresa'
          ? await getCompanyEventsService(sel.id)
          : await getClientEventsService(sel.id);

      const payload = res?.data || {};
      setEntityInfo(payload.entity || null);
      setAllEvents(Array.isArray(payload.eventos) ? payload.eventos : []);
    } catch {
      showToast('Error al cargar los eventos de la selección', 'error');
      setAllEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSelectClient = useCallback(
    (client) => {
      const sel = {
        tipo: 'cliente',
        id: client.id,
        label: client.full_name || 'cliente',
        empresa: client.empresa || null,
        email: client.email || null,
        num_tel: client.num_tel || null,
      };
      setSelection(sel);
      setFilters(DEFAULT_FILTERS);
      fetchEntityEvents(sel);
    },
    [fetchEntityEvents]
  );

  const handleSelectCompany = useCallback(
    (emp) => {
      const sel = {
        tipo: 'empresa',
        id: emp.id,
        label: emp.empresa || 'empresa',
        rfc: emp.rfc_empresa || null,
        num_tel: emp.num_tel_empresa || null,
      };
      setSelection(sel);
      setFilters(DEFAULT_FILTERS);
      fetchEntityEvents(sel);
    },
    [fetchEntityEvents]
  );

  const handleClearSelection = useCallback(() => {
    setSelection(null);
    setEntityInfo(null);
    setAllEvents([]);
    setFilters(DEFAULT_FILTERS);
  }, []);

  const handleFiltersChange = useCallback((patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  // Filtrado y ordenamiento local (reactivo e instantáneo sobre las cotizaciones cargadas)
  const filteredEvents = useMemo(() => {
    let list = allEvents;

    if (filters.status !== '') {
      const targetStatus = Number(filters.status);
      list = list.filter((e) => Number(e.estatus) === targetStatus);
    }

    if (filters.dateFrom) {
      list = list.filter((e) => {
        const d = String(e.fecha_evento || '').substring(0, 10);
        return d && d >= filters.dateFrom;
      });
    }

    if (filters.dateTo) {
      list = list.filter((e) => {
        const d = String(e.fecha_evento || '').substring(0, 10);
        return d && d <= filters.dateTo;
      });
    }

    if (filters.search.trim() !== '') {
      const q = filters.search.trim().toLowerCase();
      list = list.filter((e) => {
        const folio = `#${e.no_cotizacion}`.toLowerCase();
        const name = String(e.full_name || '').toLowerCase();
        const emp = String(e.empresa || '').toLowerCase();
        const tipo = String(e.tipo_evento || '').toLowerCase();
        return (
          folio.includes(q) ||
          String(e.id).includes(q) ||
          name.includes(q) ||
          emp.includes(q) ||
          tipo.includes(q)
        );
      });
    }

    const sorted = [...list];
    switch (filters.sort) {
      case 'id_asc':
        sorted.sort((a, b) => a.id - b.id);
        break;
      case 'fecha_desc':
        sorted.sort((a, b) => String(b.fecha_evento || '').localeCompare(String(a.fecha_evento || '')));
        break;
      case 'fecha_asc':
        sorted.sort((a, b) => String(a.fecha_evento || '').localeCompare(String(b.fecha_evento || '')));
        break;
      case 'total_desc':
        sorted.sort((a, b) => Number(b.total_cotizacion || 0) - Number(a.total_cotizacion || 0));
        break;
      case 'perdidas_desc':
        sorted.sort((a, b) => Number(b.perdidas || 0) - Number(a.perdidas || 0));
        break;
      case 'id_desc':
      default:
        sorted.sort((a, b) => b.id - a.id);
        break;
    }

    return sorted;
  }, [allEvents, filters]);

  const filteredSummary = useMemo(() => {
    let subtotal_sin_iva = 0;
    let iva = 0;
    let total_con_iva = 0;
    let descuento_monto = 0;
    let total_cotizacion = 0;
    let perdidas = 0;
    let eventos_con_perdidas = 0;

    filteredEvents.forEach((e) => {
      subtotal_sin_iva += Number(e.subtotal_sin_iva || 0);
      iva += Number(e.iva || 0);
      total_con_iva += Number(e.total_con_iva || 0);
      descuento_monto += Number(e.descuento_monto || 0);
      total_cotizacion += Number(e.total_cotizacion || 0);
      const p = Number(e.perdidas || 0);
      perdidas += p;
      if (p > 0) eventos_con_perdidas += 1;
    });

    return {
      total_eventos: filteredEvents.length,
      subtotal_sin_iva,
      iva,
      total_con_iva,
      descuento_monto,
      total_cotizacion,
      perdidas,
      eventos_con_perdidas,
    };
  }, [filteredEvents]);

  const handleOpenPdf = useCallback(async (eventId) => {
    try {
      await openEventPdfById(eventId);
    } catch {
      showToast('No se pudo abrir el PDF de la cotización', 'error');
    }
  }, []);

  const handleEditEvent = useCallback(
    (eventId) => {
      navigate(`/events/edit/${eventId}`);
    },
    [navigate]
  );

  const handleExportCsv = useCallback(() => {
    if (!filteredEvents.length) return;

    const headers = [
      'No. cotización',
      'Fecha evento',
      'Cliente',
      'Empresa',
      'Tipo',
      'Estatus',
      'Subtotal',
      'IVA (16%)',
      'Total con IVA',
      'Descuento',
      'Total cotización',
      'Pérdidas',
    ];

    const rows = filteredEvents.map((e) => [
      `#${e.no_cotizacion}`,
      formatDateDMY(e.fecha_evento),
      e.full_name || '',
      e.empresa || '',
      e.tipo_evento || '',
      e.estatus_label || '',
      Number(e.subtotal_sin_iva || 0).toFixed(2),
      Number(e.iva || 0).toFixed(2),
      Number(e.total_con_iva || 0).toFixed(2),
      Number(e.descuento_monto || 0).toFixed(2),
      Number(e.total_cotizacion || 0).toFixed(2),
      Number(e.perdidas || 0).toFixed(2),
    ]);

    const esc = (v) => {
      const s = String(v == null ? '' : v);
      return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const lines = [
      headers.map(esc).join(','),
      ...rows.map((r) => r.map(esc).join(',')),
    ];
    const csv = `\uFEFF${lines.join('\r\n')}`;

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (selection?.label || 'cliente')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '_');
    a.href = url;
    a.download = `eventos_${safeName || 'cliente'}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [filteredEvents, selection]);

  return (
    <div className="container-fluid ce-page">
      {/* Encabezado y buscador */}
      <div className="filter-section mb-4">
        <div className="mb-3">
          <h4 className="ce-header-title">Eventos por cliente o empresa</h4>
          <p className="ce-header-sub">
            Busca un cliente o una empresa para consultar todas sus cotizaciones: folio, fecha del
            evento, montos (subtotal, IVA, total con IVA, descuento) y pérdidas registradas.
          </p>
        </div>

        <ClientSearchAutocomplete
          onSelectClient={handleSelectClient}
          onSelectCompany={handleSelectCompany}
        />
      </div>

      {/* Contenido cuando hay selección */}
      {selection ? (
        <>
          <ClientSummarySection
            selection={selection}
            entityInfo={entityInfo}
            summary={filteredSummary}
            onClear={handleClearSelection}
          />

          <ClientEventsTable
            events={filteredEvents}
            loading={loading}
            selection={selection}
            canEditQuote={canEditQuote}
            filters={filters}
            onFiltersChange={handleFiltersChange}
            onResetFilters={handleResetFilters}
            onViewEvent={(ev) => setSelectedEventModal(ev)}
            onEditEvent={handleEditEvent}
            onOpenPdf={handleOpenPdf}
            onExportCsv={handleExportCsv}
          />
        </>
      ) : (
        <div className="ce-empty-state">
          <i className="bi bi-person-lines-fill fs-1 d-block mb-2 text-primary opacity-75" />
          <h6 className="fw-semibold mb-1" style={{ color: 'var(--slm-text-title)' }}>
            Selecciona un cliente o empresa
          </h6>
          <p className="small mb-0">
            Usa el buscador superior para encontrar un cliente o empresa y visualizar su historial
            completo de cotizaciones, montos y pérdidas.
          </p>
        </div>
      )}

      {/* Modal de detalle de evento (reutilizado del módulo de eventos) */}
      {selectedEventModal && (
        <EventDetailsModal
          event={selectedEventModal}
          userRole={userRole}
          onClose={() => setSelectedEventModal(null)}
          onEdit={(ev) => {
            setSelectedEventModal(null);
            navigate(`/events/edit/${ev.id}`);
          }}
        />
      )}
    </div>
  );
}
