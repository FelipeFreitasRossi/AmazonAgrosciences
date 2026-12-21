import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { Leaf } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout.tsx';
import { useAuth } from '@/contexts/AuthContext.tsx';
import DashboardPage from '@/pages/Dashboard/DashboardPage.tsx';
import LoginPage from '@/pages/Login/LoginPage.tsx';
import MapPage from '@/pages/Map/MapPage.tsx';
import MovementsPage from '@/pages/Movements/MovementsPage.tsx';
import ProductsPage from '@/pages/Products/ProductsPage.tsx';
import UsersPage from '@/pages/Users/UsersPage.tsx';
import WarehousesPage from '@/pages/Warehouses/WarehousesPage.tsx';

function Splash() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 4000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', color: 'var(--color-brand-600)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
        <Leaf size={34} className="pulse" />
        <span className="muted">Carregando...</span>
        {slow && (
          <span className="muted" style={{ maxWidth: 300, textAlign: 'center', fontSize: 13 }}>
            O servidor está acordando (hospedagem gratuita). Na primeira vez do dia isso pode levar até 1 minuto.
          </span>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const { user, isAdmin, checking } = useAuth();

  if (checking) return <Splash />;
  if (!user) return <LoginPage />;

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="mapa" element={<MapPage />} />
        <Route path="produtos" element={<ProductsPage />} />
        <Route path="movimentacoes" element={<MovementsPage />} />
        <Route path="galpoes" element={<WarehousesPage />} />
        {isAdmin && <Route path="usuarios" element={<UsersPage />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
