'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { UserPlus, Loader2, Save } from 'lucide-react';
import { Switch } from '../ui/switch';
import { Combobox } from '../ui/combobox';
import { useAuth } from '@/contexts/auth-context';
import type { DeliveryRecord } from '../reparto/reparto-dashboard';

const clientFormSchema = z.object({
  id: z.number().optional(),
  apellido: z.string().min(2, { message: 'El apellido es requerido.' }),
  nombre: z.string().min(2, { message: 'El nombre es requerido.' }),
  dni: z.string().optional(),
  telefono: z.string().min(8, { message: 'El teléfono debe tener al menos 8 dígitos.' }),
  direccion: z.string().min(5, { message: 'La dirección es requerida.' }),
  barrio: z.string().min(2, { message: 'El barrio es requerido.' }),
  zona: z.string({ required_error: 'Debe seleccionar una zona.' }),
  esEmpresa: z.boolean().default(false),
});

export interface ClientFormValues {
  estado: 'Activo' | 'Inactivo';
  apellido: string;
  nombre: string;
  telefono: string;
  direccion: string;
  barrio: string;
  zona: string;
  esEmpresa: boolean;
  id?: number;
  dni?: string;
  envasesEnPosesion: DeliveryRecord;
}


interface AddClientFormProps {
    onSubmit: (data: ClientFormValues) => void;
    clientToEdit: ClientFormValues | null;
}

export function AddClientForm({ onSubmit, clientToEdit }: AddClientFormProps) {
  const { clients } = useAuth();
  const [barrios, setBarrios] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    const uniqueBarrios = [...new Set(clients.map(c => c.barrio.toLowerCase()))];
    setBarrios(uniqueBarrios.map(b => ({ value: b, label: b.charAt(0).toUpperCase() + b.slice(1) })));
  }, [clients]);

  const form = useForm<z.infer<typeof clientFormSchema>>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: {
      apellido: '',
      nombre: '',
      dni: '',
      telefono: '',
      direccion: '',
      barrio: '',
      esEmpresa: false,
    },
  });

  useEffect(() => {
    if (clientToEdit) {
      form.reset(clientToEdit);
    } else {
      form.reset({
        apellido: '',
        nombre: '',
        dni: '',
        telefono: '',
        direccion: '',
        barrio: '',
        zona: undefined,
        esEmpresa: false,
      });
    }
  }, [clientToEdit, form]);

  const handleFormSubmit = (data: z.infer<typeof clientFormSchema>) => {
    const clientData: ClientFormValues = {
        ...data,
        direccion: data.direccion.trim(),
        barrio: data.barrio.trim(),
        estado: clientToEdit?.estado || 'Activo',
        envasesEnPosesion: clientToEdit?.envasesEnPosesion || {},
    }
    onSubmit(clientData);
    form.reset();
  };
  
  const isEditing = !!clientToEdit;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4 pt-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="apellido"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Apellido</FormLabel>
                <FormControl>
                  <Input placeholder="Pérez" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="nombre"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Nombre</FormLabel>
                <FormControl>
                  <Input placeholder="Juan" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
                control={form.control}
                name="dni"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>DNI</FormLabel>
                    <FormControl>
                    <Input placeholder="12.345.678" {...field} />
                    </FormControl>
                    <FormMessage />
                </FormItem>
                )}
            />
            <FormField
                control={form.control}
                name="telefono"
                render={({ field }) => (
                <FormItem>
                    <FormLabel>Teléfono</FormLabel>
                    <FormControl>
                    <Input placeholder="3511234567" {...field} />
                    </FormControl>
                    <FormMessage />
                </FormItem>
                )}
            />
        </div>
        <FormField
            control={form.control}
            name="direccion"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Dirección</FormLabel>
                <FormControl>
                  <Input placeholder="Av. Siempre Viva 123" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="barrio"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Barrio</FormLabel>
                  <Combobox
                    options={barrios}
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="Seleccione o cree un barrio"
                    searchPlaceholder='Buscar barrio...'
                    noResultsText='No se encontró el barrio.'
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
            control={form.control}
            name="zona"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Zona</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccione una zona" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((zone) => (
                      <SelectItem key={zone} value={String(zone)}>
                        Zona {zone}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
            control={form.control}
            name="esEmpresa"
            render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                    <div className="space-y-0.5">
                        <FormLabel>Es Empresa</FormLabel>
                         <FormMessage />
                    </div>
                    <FormControl>
                        <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        />
                    </FormControl>
                </FormItem>
            )}
        />
        <Button type="submit" disabled={form.formState.isSubmitting} className="w-full">
          {form.formState.isSubmitting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            isEditing ? <Save className="mr-2 h-4 w-4" /> : <UserPlus className="mr-2 h-4 w-4" />
          )}
          {isEditing ? 'Guardar Cambios' : 'Registrar Cliente'}
        </Button>
      </form>
    </Form>
  );
}
