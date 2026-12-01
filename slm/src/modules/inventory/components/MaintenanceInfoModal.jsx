import React, { useEffect, useState } from 'react';
import { getInventoryMaintenanceInfoService } from '../services/inventory.service';

export default function MaintenanceInfoModal({ open, onClose }) {
    const [loading, setLoading] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [categories, setCategories] = useState([]);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!open || loaded) return;
        let active = true;

        const load = async () => {
            setLoading(true);
            setError(null);
            try {
                const res = await getInventoryMaintenanceInfoService();
                if (!active) return;
                setCategories(res?.data?.categorias || []);
                setLoaded(true);
            } catch (err) {
                if (!active) return;
                setError('Error al cargar los días de mantenimiento por categoría.');
            } finally {
                if (active) setLoading(false);
            }
        };

        load();
        return () => {
            active = false;
        };
    }, [open, loaded]);

    if (!open) return null;

    return (
        <div
            className="inv-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="inv-modal-dialog">
                <div className="inv-modal-header">
                    <h5 className="inv-modal-title">
                        <i className="bi bi-info-circle text-primary"></i>
                        <span>Días de mantenimiento por categoría</span>
                    </h5>
                    <button
                        type="button"
                        className="inv-modal-close"
                        onClick={onClose}
                        aria-label="Cerrar"
                    >
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <div className="inv-modal-body">
                    <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                        Cuando <b>“Incluir mantenimiento”</b> está activo, un producto sigue ocupado{' '}
                        <b>después</b> de la recolección durante sus días de mantenimiento (rango efectivo =
                        entrega … recolección + días de mantenimiento), por lo que no cuenta como disponible
                        durante ese periodo. Los días de mantenimiento se configuran <b>por producto</b>;
                        abajo se resumen los valores que se están considerando en cada categoría.
                    </p>

                    {loading ? (
                        <div className="text-center text-muted py-4">
                            <i className="bi bi-arrow-repeat idia-spin me-2"></i>
                            Cargando…
                        </div>
                    ) : error ? (
                        <div className="text-danger py-3">{error}</div>
                    ) : categories.length === 0 ? (
                        <div className="text-muted py-3">Sin datos de categorías.</div>
                    ) : (
                        <>
                            <div className="table-responsive">
                                <table className="table table-sm align-middle mb-0 table-custom">
                                    <thead>
                                        <tr>
                                            <th>Categoría</th>
                                            <th>Días de mantenimiento</th>
                                            <th className="text-end">Productos</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {categories.map((cat) => (
                                            <tr key={cat.categoria}>
                                                <td className="fw-semibold">{cat.categoria}</td>
                                                <td>
                                                    <div className="d-flex flex-wrap gap-2">
                                                        {(cat.valores || []).map((v) => (
                                                            <span key={`${cat.categoria}-${v.dias}`}>
                                                                <span
                                                                    className={`maint-days ${
                                                                        v.dias === 0 ? 'zero' : ''
                                                                    }`}
                                                                >
                                                                    {v.dias} d
                                                                </span>{' '}
                                                                <span className="maint-count">
                                                                    ({v.total})
                                                                </span>
                                                            </span>
                                                        ))}
                                                    </div>
                                                </td>
                                                <td className="text-end text-muted">{cat.total}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <div className="text-muted mt-2" style={{ fontSize: '0.75rem' }}>
                                El número entre paréntesis es cuántos productos de esa categoría usan ese
                                valor. “0 d” = sin mantenimiento (se libera el mismo día de la recolección).
                            </div>
                        </>
                    )}
                </div>

                <div className="inv-modal-footer">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}
