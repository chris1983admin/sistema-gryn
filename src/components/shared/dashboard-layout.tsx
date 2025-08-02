
'use client';

import { useRouter } from 'next/navigation';
import { Droplets, LogOut } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/contexts/auth-context';

type DashboardLayoutProps = {
  children: React.ReactNode;
  role: 'Administración' | 'Despacho' | 'Reparto';
};

/**
 * Componente de layout para los paneles de control.
 * Proporciona una estructura consistente con encabezado y navegación.
 * @param {React.ReactNode} children - El contenido de la página a renderizar.
 * @param {string} role - El rol del usuario actual para mostrar en el encabezado.
 */
export function DashboardLayout({ children, role }: DashboardLayoutProps) {
  const router = useRouter();
  const { logout, userRole } = useAuth();

  const handleLogout = async () => {
    await logout();
  }

  const handleTitleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if(userRole) {
      router.push(`/${userRole}`);
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b bg-card px-4 md:px-6">
        <nav className="flex w-full items-center gap-6 text-lg font-medium md:text-sm">
          <a
            href="#"
            className="flex items-center gap-2 text-lg font-semibold md:text-base"
            onClick={handleTitleClick}
          >
            <Droplets className="h-7 w-7 text-primary" />
            <span className="font-headline">Agua Gryn Control</span>
          </a>
          <div className="ml-auto flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className='hidden sm:inline'>Rol:</span>
              <span className="font-semibold text-foreground">{role}</span>
            </div>
            <Separator orientation="vertical" className="h-6" />
            <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Cerrar sesión">
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </nav>
      </header>
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
