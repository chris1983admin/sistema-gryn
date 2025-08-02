
import { LoginForm } from '@/components/auth/login-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Droplets } from 'lucide-react';

/**
 * Página de inicio de sesión de la aplicación.
 * Permite a los usuarios seleccionar su rol y acceder a su panel correspondiente.
 */
export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="flex flex-col items-center justify-center w-full max-w-md">
        <Card className="w-full shadow-2xl">
          <CardHeader className="text-center">
            <div className="mx-auto bg-primary/20 p-3 rounded-full mb-4">
              <Droplets className="h-10 w-10 text-primary" />
            </div>
            <CardTitle className="text-3xl font-bold font-headline">Agua Gryn Control</CardTitle>
            <CardDescription>Bienvenido. Ingrese sus credenciales para continuar.</CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm />
          </CardContent>
        </Card>
        <p className="mt-4 text-xs text-muted-foreground">© {new Date().getFullYear()} Agua Gryn. Todos los derechos reservados.</p>
      </div>
    </main>
  );
}
