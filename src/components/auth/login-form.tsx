
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building, Truck, UserCog, LogIn, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/auth-context';
import { useToast } from '@/hooks/use-toast';

/**
 * Componente de formulario de inicio de sesión.
 * Permite al usuario seleccionar un rol y navegar al panel correspondiente.
 */
export function LoginForm() {
  const router = useRouter();
  const { login } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  /**
   * Maneja el envío del formulario.
   * Redirige al usuario según el rol seleccionado.
   */
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role || !email || !password) {
      setError('Por favor, complete todos los campos.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      await login(email, password, role);
      // Redirection is handled by the AuthProvider now
    } catch (err: any) {
      console.error(err);
      toast({
        title: 'Error de autenticación',
        description: err.message || 'Ocurrió un error al iniciar sesión.',
        variant: 'destructive',
      });
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleLogin} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          placeholder="usuario@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
       <div className="space-y-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="role-select">Rol de Usuario</Label>
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger id="role-select" className="w-full">
            <SelectValue placeholder="Seleccione su rol..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="admin">
              <div className="flex items-center gap-2">
                <UserCog className="h-4 w-4" />
                <span>Administración</span>
              </div>
            </SelectItem>
            <SelectItem value="despacho">
              <div className="flex items-center gap-2">
                <Building className="h-4 w-4" />
                <span>Despacho</span>
              </div>
            </SelectItem>
            <SelectItem value="reparto">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4" />
                <span>Reparto</span>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
        {error && <p className="text-sm text-destructive mt-1">{error}</p>}
      </div>
      <Button type="submit" className="w-full" size="lg" disabled={loading}>
        {loading ? <Loader2 className="animate-spin" /> : <LogIn className="mr-2 h-5 w-5" />}
        Ingresar
      </Button>
    </form>
  );
}
