import React from 'react';
import { NavLink } from 'react-router-dom';
import PropTypes from 'prop-types';
import { useAuth } from '../modules/auth/hooks/useAuth';

const MENU_SECTIONS = [
  {
    title: null, // Sección Principal
    items: [
      { to: '/dashboard', icon: 'bi-speedometer2', label: 'Inicio', end: true },
      { to: '/calendar', icon: 'bi-calendar-event', label: 'Agenda', end: true },
      { to: '/events', icon: 'bi-receipt', label: 'Cotizaciones', end: true },
      { to: '/products', icon: 'bi-box-seam', label: 'Productos', end: true },
      { to: '/inventory', icon: 'bi-clipboard-data', label: 'Inventario', end: true },
      { to: '/inventory/day', icon: 'bi-calendar3-week', label: 'Inventario por día', end: true },
      { to: '/events/warehouse', icon: 'bi-truck', label: 'Eventos en curso', end: true },
      { to: '/users', icon: 'bi-people', label: 'Usuarios', end: true },
    ],
  },
  {
    title: 'OTROS',
    items: [
      { to: '/income', icon: 'bi-cash-coin', label: 'Ingresos', end: true },
      { to: '/events/clients', icon: 'bi-person-lines-fill', label: 'Eventos por cliente', end: true },
      { to: '/reports', icon: 'bi-bar-chart', label: 'Reportes', end: true },
      { to: '/settings', icon: 'bi-gear', label: 'Config. General', end: true },
      { to: '/dashboard-legacy', icon: 'bi-arrow-left-circle', label: 'Dashboard Antiguo', end: true },
    ],
  },
];

const Sidebar = ({ isMini, onToggleMini, onCloseMobile }) => {
  const { user } = useAuth();

  const handleLinkClick = () => {
    // Si la pantalla es móvil, cerrar el drawer al navegar
    if (window.innerWidth < 1200 && onCloseMobile) {
      onCloseMobile();
    }
  };

  const displayName = user?.name || user?.email?.split('@')[0] || 'Administrador';

  return (
    <aside className="slm-sidebar">
      {/* BRAND SECTION */}
      <div className="slm-sidebar-brand">
        <div className="brand-logo-icon">
          <i className="bi bi-layers-fill"></i>
        </div>
        <div className="d-flex flex-column">
          <div className="brand-title">Sobre La Mesa</div>
          <div className="brand-subtitle">Bienvenido, {displayName}</div>
        </div>
      </div>

      {/* NAVIGATION MENU */}
      <ul className="slm-sidebar-menu">
        {MENU_SECTIONS.map((section, sIndex) => (
          <React.Fragment key={sIndex}>
            {section.title && (
              <li className="sidebar-section-title">
                <span>{section.title}</span>
              </li>
            )}
            {section.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={Boolean(item.end)}
                  className={({ isActive }) =>
                    `nav-link-custom ${isActive ? 'active' : ''}`
                  }
                  onClick={handleLinkClick}
                  title={isMini ? item.label : undefined}
                >
                  <i className={`bi ${item.icon}`}></i>
                  <span className="nav-text">{item.label}</span>
                </NavLink>
              </li>
            ))}
          </React.Fragment>
        ))}
      </ul>

      {/* FOOTER */}
      <div className="slm-sidebar-footer">
        {/* Toggle mini button visible only when not mobile */}
        <button
          type="button"
          onClick={onToggleMini}
          className="slm-sidebar-toggle-mini-btn d-none d-xl-flex"
          title={isMini ? 'Expandir barra lateral' : 'Contraer barra lateral'}
        >
          <i className={`bi ${isMini ? 'bi-chevron-double-right' : 'bi-chevron-double-left'}`}></i>
          {!isMini && <span>Contraer barra</span>}
        </button>
      </div>
    </aside>
  );
};

Sidebar.propTypes = {
  isMini: PropTypes.bool.isRequired,
  onToggleMini: PropTypes.func.isRequired,
  onCloseMobile: PropTypes.func,
};

export default Sidebar;
