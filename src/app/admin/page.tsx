
'use client';
import { AdminDashboard } from '@/components/admin/admin-dashboard';
import { DashboardLayout } from '@/components/shared/dashboard-layout';
import { withAuth } from '@/contexts/auth-context';

/**
 * Página del panel de Administración.
 * Contiene los componentes y la lógica para el rol de administrador.
 */
function AdminPage() {
  return (
    <DashboardLayout role="Administración">
      <AdminDashboard />
    </DashboardLayout>
  );
}

export default withAuth(AdminPage);
