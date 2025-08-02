'use client';
import { RepartoDashboard } from '@/components/reparto/reparto-dashboard';
import { DashboardLayout } from '@/components/shared/dashboard-layout';
import { withAuth } from '@/contexts/auth-context';

/**
 * Página del panel de Reparto.
 * Contiene los componentes y la lógica para el rol de reparto.
 */
function RepartoPage() {
  return (
    <DashboardLayout role="Reparto">
      <RepartoDashboard />
    </DashboardLayout>
  );
}

export default withAuth(RepartoPage);
