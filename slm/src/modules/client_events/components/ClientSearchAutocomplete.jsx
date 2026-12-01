import React, { useState, useEffect, useRef } from 'react';
import { searchClientEntitiesService } from '../services/clientEvents.service';

export default function ClientSearchAutocomplete({ onSelectClient, onSelectCompany }) {
  const [term, setTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState({ empresas: [], clientes: [] });
  const containerRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (ev) => {
      if (containerRef.current && !containerRef.current.contains(ev.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = term.trim();
    if (timerRef.current) clearTimeout(timerRef.current);

    if (trimmed.length < 2) {
      setOpen(false);
      setLoading(false);
      return;
    }

    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchClientEntitiesService(trimmed);
        const payload = res?.data || {};
        setResults({
          empresas: Array.isArray(payload.empresas) ? payload.empresas : [],
          clientes: Array.isArray(payload.clientes) ? payload.clientes : [],
        });
        setOpen(true);
      } catch {
        setResults({ empresas: [], clientes: [] });
        setOpen(false);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [term]);

  const handlePickCompany = (emp) => {
    setOpen(false);
    setTerm('');
    onSelectCompany(emp);
  };

  const handlePickClient = (client) => {
    setOpen(false);
    setTerm('');
    onSelectClient(client);
  };

  const hasResults = results.empresas.length > 0 || results.clientes.length > 0;

  return (
    <div className="ce-search-wrapper" ref={containerRef}>
      <label
        htmlFor="ce-search-input"
        className="form-label fw-semibold small text-uppercase mb-2"
        style={{ color: 'var(--slm-text-subtitle)', letterSpacing: '0.04em' }}
      >
        Buscar Cliente o Empresa
      </label>

      <div className="slm-search-pill-container">
        <i className="bi bi-search slm-search-pill-icon" />
        <input
          id="ce-search-input"
          type="text"
          className="slm-search-pill-input"
          placeholder="Escribe el nombre del cliente, empresa o RFC (mín. 2 caracteres)..."
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onFocus={() => {
            if (term.trim().length >= 2 && (hasResults || !loading)) {
              setOpen(true);
            }
          }}
          autoComplete="off"
        />
        {loading && (
          <span
            className="spinner-border spinner-border-sm text-primary me-2"
            role="status"
            aria-hidden="true"
          />
        )}
        {term && (
          <button
            type="button"
            className="slm-search-pill-clear-btn"
            onClick={() => {
              setTerm('');
              setOpen(false);
            }}
            title="Limpiar búsqueda"
          >
            <i className="bi bi-x-lg" />
          </button>
        )}
      </div>

      {open && (
        <div className="ce-results-dropdown">
          {!hasResults ? (
            <div className="p-3 text-center small" style={{ color: 'var(--slm-text-subtitle)' }}>
              Sin coincidencias para &ldquo;{term.trim()}&rdquo;
            </div>
          ) : (
            <>
              {results.empresas.length > 0 && (
                <>
                  <div className="ce-group-header">
                    <i className="bi bi-building" /> Empresas ({results.empresas.length})
                  </div>
                  {results.empresas.map((emp) => {
                    const meta = [emp.rfc_empresa, emp.num_tel_empresa].filter(Boolean).join(' · ');
                    return (
                      <button
                        key={`emp-${emp.id}`}
                        type="button"
                        className="ce-result-item"
                        onClick={() => handlePickCompany(emp)}
                      >
                        <div className="ce-result-name">
                          <span>{emp.empresa || '(Sin nombre)'}</span>
                          <span className="ce-type-pill empresa">Empresa</span>
                        </div>
                        {meta && <div className="ce-result-meta">{meta}</div>}
                      </button>
                    );
                  })}
                </>
              )}

              {results.clientes.length > 0 && (
                <>
                  <div className="ce-group-header">
                    <i className="bi bi-person" /> Clientes ({results.clientes.length})
                  </div>
                  {results.clientes.map((c) => {
                    const meta = [c.empresa, c.email, c.num_tel].filter(Boolean).join(' · ');
                    return (
                      <button
                        key={`cli-${c.id}`}
                        type="button"
                        className="ce-result-item"
                        onClick={() => handlePickClient(c)}
                      >
                        <div className="ce-result-name">
                          <span>{c.full_name || '(Sin nombre)'}</span>
                          <span className="ce-type-pill cliente">Cliente</span>
                        </div>
                        {meta && <div className="ce-result-meta">{meta}</div>}
                      </button>
                    );
                  })}
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
