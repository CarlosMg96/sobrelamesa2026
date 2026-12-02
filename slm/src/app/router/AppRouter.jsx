// app/router/AppRouter.jsx
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../../modules/auth/hooks/useAuth';
import LoginPage from '../../modules/auth/pages/LoginPage';
import Dashboard from '../../modules/dashboard/pages/dashboard';
import Page404 from '../../modules/errors/pages/404';
import PublicLayout from '../../layouts/PublicLayout';
import PrivateLayout from '../../layouts/PrivateLayout';
import ListEvents from '../../modules/events/pages/listEvents';
import CalendarPage from '../../modules/events/pages/calendar';
import Quote from '../../modules/events/pages/quote';
import QuoteEditor from '../../modules/events/pages/QuoteEditor';
import ListProducts from '../../modules/products/pages/listProducts';
import InventoryPage from '../../modules/inventory/pages/InventoryPage';
import InventoryDayPage from '../../modules/inventory/pages/InventoryDayPage';
import ClientEventsPage from '../../modules/client_events/pages/ClientEventsPage';
import IncomePage from '../../modules/income/pages/IncomePage';
import UsersPage from '../../modules/users/pages/UsersPage';
import WarehouseEventsPage from '../../modules/warehouse/pages/WarehouseEventsPage';
import ReportsPage from '../../modules/reports/pages/ReportsPage';
import SettingsPage from '../../modules/settings/pages/SettingsPage';
import PublicQuotePage from '../../modules/public/pages/PublicQuotePage';
import PublicLogisticsPage from '../../modules/public/pages/PublicLogisticsPage';
import PublicPoliciesPage from '../../modules/public/pages/PublicPoliciesPage';

function PublicRoute({ children }) {
  const { user } = useAuth();
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div>Cargando...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function AppRouter() {
  return (
    <Routes>
      {/* Vistas públicas accesibles con o sin sesión (clientes y previsualización) */}
      <Route path="/cotizacion/:token" element={<PublicQuotePage />} />
      <Route path="/cotizacion_web/:token" element={<PublicQuotePage />} />
      <Route path="/orden_logistica/:token" element={<PublicLogisticsPage />} />
      <Route path="/web_politicas" element={<PublicPoliciesPage />} />

      {/* Rutas solo para usuarios no autenticados */}
      <Route element={<PublicRoute><PublicLayout /></PublicRoute>}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/events/quote" element={<Quote />} />
        <Route path="*" element={<Page404 />} />
      </Route>

      {/* Rutas privadas */}
      <Route element={<PrivateRoute><PrivateLayout /></PrivateRoute>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/events" element={<ListEvents />} />
        <Route path="/events/new" element={<QuoteEditor />} />
        <Route path="/events/edit/:id" element={<QuoteEditor />} />
        <Route path="/products" element={<ListProducts />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/inventory/day" element={<InventoryDayPage />} />
        <Route path="/inventory-daily" element={<Navigate to="/inventory/day" replace />} />
        <Route path="/events/clients" element={<ClientEventsPage />} />
        <Route path="/income" element={<IncomePage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/events/warehouse" element={<WarehouseEventsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}
