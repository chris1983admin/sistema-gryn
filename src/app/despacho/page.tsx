
'use client';

import { DespachoDashboard } from '@/components/despacho/despacho-dashboard';
import { DashboardLayout } from '@/components/shared/dashboard-layout';
import { withAuth } from '@/contexts/auth-context';

/**
 * Página del panel de Despacho.
 * Contiene los componentes y la lógica para el rol de despacho.
 */
function DespachoPage() {
  return (
    <DashboardLayout role="Despacho">
      <DespachoDashboard />
    </DashboardLayout>
  );
}

export default withAuth(DespachoPage);
