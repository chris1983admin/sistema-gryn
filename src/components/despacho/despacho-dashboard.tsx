'use client';

import { DeliveryRecord } from "@/contexts/auth-context";

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Package, ArrowDownToLine, ArrowUpFromLine, ArchiveRestore, Plus, Minus, Warehouse, Loader2, CheckCircle, ThumbsUp, ThumbsDown } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Separator } from '../ui/separator';
import { Form, FormControl, FormField, FormItem, FormMessage } from '../ui/form';
import { useAuth, type FullInventoryItem, type InventoryItem, type Shipment } from '@/contexts/auth-context';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { HistoryLog } from '../shared/history-log';


const productIds = ['bidon20L', 'bidon10L', 'sifonSoda', 'cajonSoda'] as const;

const generateSchema = (keys: readonly string[]) => {
  const shape: Record<string, z.ZodTypeAny> = {};
  keys.forEach(key => {
    shape[key] = z.coerce.number().min(0).default(0);
  });
  return z.object(shape);
};


const formSchema = generateSchema(productIds);

type FormValues = z.infer<typeof formSchema>;


const ActionCard = ({ title, description, children, buttonText, onAction, ButtonIcon, isLoading }: {
  title: string;
  description: string;
  children: React.ReactNode;
  buttonText: string;
  onAction: () => void;
  ButtonIcon: React.ComponentType<{ className?: string }>;
  isLoading: boolean;
}) => (
  <Card>
    <CardHeader>
      <CardTitle>{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      {children}
      <Button onClick={onAction} className="w-full" disabled={isLoading}>
        {isLoading ? <Loader2 className="animate-spin" /> : <ButtonIcon className="mr-2 h-4 w-4" />}
        {buttonText}
      </Button>
    </CardContent>
  </Card>
);


export function DespachoDashboard() {
  const { toast } = useToast();
  const {
    despachoInventory,
    setDespachoInventory,
    repartoInventory,
    setRepartoInventory,
    lastShipment,
    setLastShipment,
    pendingReturn,
    setPendingReturn,
    routeSheet,
    logHistory,
    history,
    setDiscrepancyReport,
  } = useAuth();
  const [lastSent, setLastSent] = useState<FormValues | null>(null);
  
  const fullDespachoInventory: FullInventoryItem[] = useMemo(() => [
      { id: 'bidon20L', name: 'Bidón 20L', stock: 0, icon: Package },
      { id: 'bidon10L', name: 'Bidón 10L', stock: 0, icon: Package },
      { id: 'sifonSoda', name: 'Sifón de Soda', stock: 0, icon: Package },
      { id: 'cajonSoda', name: 'Cajón p/soda', stock: 0, icon: Package },
      { id: 'bidon20L-vacio', name: 'Bidón 20L (Vacío)', stock: 0, icon: Package },
      { id: 'bidon10L-vacio', name: 'Bidón 10L (Vacío)', stock: 0, icon: Package },
      { id: 'sifonSoda-vacio', name: 'Sifón de Soda (Vacío)', stock: 0, icon: Package },
      { id: 'cajonSoda-vacio', name: 'Cajón p/soda (Vacío)', stock: 0, icon: Package },
  ].map(item => {
    const found = despachoInventory.find(i => i.id === item.id);
    return found ? { ...item, stock: found.stock } : item;
  }), [despachoInventory]);

  const productList = fullDespachoInventory.filter(item => !item.id.includes('-vacio'));


  const defaultFormValues = {
    bidon20L: 0,
    bidon10L: 0,
    sifonSoda: 0,
    cajonSoda: 0,
  };

  const receiveForm = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: defaultFormValues });
  const sendForm = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: defaultFormValues });

  const formatDetails = (data: FormValues) => {
      return Object.entries(data)
          .filter(([, value]) => value > 0)
          .map(([key, value]) => {
              const productName = productList.find(p => p.id === key)?.name || key;
              return `${productName}: ${value}`;
          })
          .join(', ');
  };

  const updateInventory = (
    inventory: InventoryItem[],
    updates: Partial<Record<string, number>>,
    operation: 'add' | 'subtract'
  ): InventoryItem[] => {
    let newInventory = [...inventory];
    Object.keys(updates).forEach(key => {
        const itemIndex = newInventory.findIndex(item => item.id === key);
        const updateValue = updates[key] || 0;
        if (itemIndex > -1) {
            const currentItem = newInventory[itemIndex];
            const newStock = operation === 'add' ? currentItem.stock + updateValue : currentItem.stock - updateValue;
            newInventory[itemIndex] = { ...currentItem, stock: Math.max(0, newStock) };
        } else if (operation === 'add') {
             const productName = productList.find(p => p.id === key)?.name || key.replace('-vacio', ' (Vacío)');
             newInventory.push({ id: key, name: productName, stock: updateValue });
        }
    });
    return newInventory;
  };

  const handleReceive = async (data: FormValues) => {
    await setDespachoInventory(prev => updateInventory(prev, data, 'add'));
    await logHistory('Recepción de Mercadería', formatDetails(data));
    toast({ title: 'Mercadería Recibida', description: 'El stock de despacho ha sido actualizado.' });
    receiveForm.reset(defaultFormValues);
  };
  
  const handleSend = async (data: FormValues) => {
    // Check if there is already an active route sheet that hasn't been conciliated
    if (lastShipment && !pendingReturn) {
         toast({
            variant: 'destructive',
            title: 'Error: Jornada en Curso',
            description: 'No se puede enviar nueva mercadería hasta que la jornada actual de reparto sea finalizada y conciliada.',
        });
        return;
    }

    // Clear previous discrepancy report
    await setDiscrepancyReport(null);

    // Verificar si hay stock suficiente en despacho
    for (const key of Object.keys(data)) {
        const itemInStock = despachoInventory.find(i => i.id === key);
        if (!itemInStock || itemInStock.stock < (data as any)[key]) {
            const productName = productList.find(p => p.id === key)?.name || key;
            toast({ variant: 'destructive', title: 'Error de Stock', description: `No hay suficiente stock de ${productName} para enviar.` });
            return;
        }
    }
    
    // Actualizar inventarios
    const newRepartoInventory = updateInventory(repartoInventory, data, 'add');
    await setDespachoInventory(prev => updateInventory(prev, data, 'subtract'));
    await setRepartoInventory(newRepartoInventory);

    setLastSent(data);
    await setLastShipment(data);
    const details = formatDetails(data)
    await logHistory('Envío a Reparto', details);
    await logHistory('Recepción de Mercadería', details, 'Reparto');
    toast({ title: 'Mercadería Enviada', description: 'El stock de despacho y reparto ha sido actualizado.' });
    sendForm.reset(defaultFormValues);
  };

 const handleAcceptReturn = async () => {
    if (!pendingReturn || !lastShipment) return;

    // 1. Calculate total sold items from the route sheet
    const totalSold: DeliveryRecord = {};
    productIds.forEach(id => { totalSold[id] = 0; });
    routeSheet.forEach(entry => {
        if (entry.deliveryStatus === 'delivered') {
            Object.entries(entry.deliveredItems).forEach(([productId, qty]) => {
                if (totalSold[productId] !== undefined) {
                    totalSold[productId] += qty as number;
                }
            });
        }
    });

    // 2. Calculate expected sobrante and check for discrepancies
    const expectedSobrante: Shipment = {};
    const discrepancyItems = [];
    let hasDiscrepancy = false;

    for (const id of productIds) {
        expectedSobrante[id] = (lastShipment[id] || 0) - (totalSold[id] || 0);
        const actualSobrante = pendingReturn.llenos[id] || 0;
        if (expectedSobrante[id] !== actualSobrante) {
            hasDiscrepancy = true;
            discrepancyItems.push({
                id,
                name: productList.find(p => p.id === id)?.name || id,
                expected: expectedSobrante[id],
                actual: actualSobrante,
                difference: actualSobrante - expectedSobrante[id],
            });
        }
    }

    // 3. Always update inventory with what was physically returned
    await setDespachoInventory(prev => {
        let tempInv = updateInventory(prev, pendingReturn.llenos, 'add');
        const vaciosUpdates = Object.entries(pendingReturn.vacios).reduce((acc, [key, value]) => {
            acc[`${key}-vacio`] = value;
            return acc;
        }, {} as Record<string, number>);
        return updateInventory(tempInv, vaciosUpdates, 'add');
    });

    // 4. If discrepancy, create report for admin
    if (hasDiscrepancy) {
        const report = {
            timestamp: new Date().toISOString(),
            items: discrepancyItems,
        };
        await setDiscrepancyReport(report);

        const reportDetails = discrepancyItems.map(d => `${d.name}: se esperaban ${d.expected}, se declararon ${d.actual} (Diferencia: ${d.difference})`).join('; ');
        await logHistory('Discrepancia Detectada', `Faltante/Sobrante en conciliación de Reparto. Detalles: ${reportDetails}`, 'Administración');
        
        toast({
            variant: 'destructive',
            title: '¡Discrepancia Detectada!',
            description: 'La conciliación no coincide. Se ha enviado un informe a Administración para su revisión. El stock se actualizó con los valores recibidos.',
        });
    } else {
        toast({ title: 'Devolución Aceptada', description: 'El stock de despacho ha sido actualizado con los retornos. No se encontraron discrepancias.' });
    }
    
    // 5. Log the accepted return
    const llenosDetails = formatDetails(pendingReturn.llenos as FormValues);
    const vaciosDetails = Object.entries(pendingReturn.vacios)
        .filter(([, value]) => value > 0)
        .map(([key, value]) => {
            const productName = productList.find(p => p.id === key)?.name || key;
            return `${productName} (Vacío): ${value}`;
        })
        .join(', ');

    await logHistory('Devolución Aceptada de Reparto', `Conciliación procesada. Llenos: ${llenosDetails || 'Ninguno'}. Vacíos: ${vaciosDetails || 'Ninguno'}`);
    
    // 6. Clear the pending state to allow for a new journey
    await setPendingReturn(null);
  };
  
  const handleRejectReturn = async () => {
      await logHistory('Devolución Rechazada de Reparto', 'La devolución pendiente fue rechazada. El administrador debe revisar la jornada.', 'Administración');
      toast({ title: 'Devolución Rechazada', description: 'La solicitud de devolución ha sido rechazada y permanece pendiente para revisión del Administrador.', variant: 'destructive' });
      return;
  };
  
  const isLoading = receiveForm.formState.isSubmitting || sendForm.formState.isSubmitting;

  return (
    <div className="container mx-auto">
      <h1 className="text-3xl font-bold mb-6 font-headline">Panel de Despacho</h1>
      <Tabs defaultValue="stock">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 mb-6">
          <TabsTrigger value="stock"><Warehouse className="mr-2 h-4 w-4"/>Stock Actual</TabsTrigger>
          <TabsTrigger value="recibir"><ArrowDownToLine className="mr-2 h-4 w-4"/>Recibir Mercadería</TabsTrigger>
          <TabsTrigger value="enviar"><ArrowUpFromLine className="mr-2 h-4 w-4"/>Enviar a Reparto</TabsTrigger>
          <TabsTrigger value="retornos" className="relative">
            <ArchiveRestore className="mr-2 h-4 w-4"/>
            Recibir de Reparto
            {pendingReturn && (
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-destructive"></span>
                </span>
            )}
            </TabsTrigger>
        </TabsList>
        
        <TabsContent value="stock">
            <div className="grid md:grid-cols-2 gap-6">
                <Card>
                    <CardHeader>
                    <CardTitle>Inventario de Despacho</CardTitle>
                    <CardDescription>Resumen del stock disponible en el área de despacho.</CardDescription>
                    </CardHeader>
                    <CardContent>
                    <ul className="space-y-4">
                        {fullDespachoInventory.map((item, index) => (
                        <li key={item.id}>
                            <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <item.icon className="h-8 w-8 text-primary" />
                                <span className="font-medium">{item.name}</span>
                            </div>
                            <span className="text-2xl font-bold">{item.stock}</span>
                            </div>
                            {index < fullDespachoInventory.length - 1 && <Separator className="mt-4" />}
                        </li>
                        ))}
                    </ul>
                    </CardContent>
                </Card>
                <HistoryLog history={history} title="Historial de Despacho" />
            </div>
        </TabsContent>

        <TabsContent value="recibir">
          <Form {...receiveForm}>
            <ActionCard 
              title="Recibir Mercadería" 
              description="Registrar la entrada de nueva mercadería al stock de despacho."
              buttonText="Añadir al Stock"
              onAction={receiveForm.handleSubmit(handleReceive)}
              ButtonIcon={Plus}
              isLoading={receiveForm.formState.isSubmitting}
            >
              <div className="grid grid-cols-2 gap-4">
                {productList.map(item => (
                  <FormField
                    key={item.id}
                    control={receiveForm.control}
                    name={item.id}
                    render={({ field }) => (
                      <FormItem>
                        <Label>{item.name}</Label>
                        <FormControl>
                          <Input type="number" placeholder="0" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            </ActionCard>
          </Form>
        </TabsContent>

        <TabsContent value="enviar">
          <Form {...sendForm}>
            <ActionCard 
              title="Enviar a Reparto" 
              description="Registrar la salida de mercadería para su distribución."
              buttonText="Enviar a Reparto"
              onAction={sendForm.handleSubmit(handleSend)}
              ButtonIcon={Minus}
              isLoading={sendForm.formState.isSubmitting}
            >
              <div className="grid grid-cols-2 gap-4">
                {productList.map(item => (
                  <FormField
                    key={item.id}
                    control={sendForm.control}
                    name={item.id}
                    render={({ field }) => (
                      <FormItem>
                        <Label>{item.name}</Label>
                        <FormControl>
                          <Input type="number" placeholder="0" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            </ActionCard>
          </Form>
            {lastSent && (
                <Card className="mt-6">
                    <CardHeader>
                        <CardTitle className='flex items-center gap-2 text-base'>
                            <CheckCircle className='h-5 w-5 text-green-600'/>
                            Último Envío Realizado
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="space-y-2 text-sm">
                        {Object.entries(lastSent)
                            .filter(([, value]) => value > 0)
                            .map(([key, value]) => {
                            const productName = productList.find(p => p.id === key)?.name || key;
                            return (
                                <li key={key} className="flex justify-between items-center">
                                    <span>{productName}</span>
                                    <span className="font-bold">{value}</span>
                                </li>
                            );
                        })}
                        </ul>
                    </CardContent>
                </Card>
            )}
        </TabsContent>

        <TabsContent value="retornos">
           <Card>
            <CardHeader>
              <CardTitle>Recibir Retornos de Reparto</CardTitle>
              <CardDescription>Acepte o rechace la devolución de mercadería de la ruta.</CardDescription>
            </CardHeader>
            <CardContent>
              {pendingReturn ? (
                <div className='space-y-4'>
                    <Alert>
                        <ArchiveRestore className="h-4 w-4" />
                        <AlertTitle>Devolución Pendiente de Aprobación</AlertTitle>
                        <AlertDescription>Reparto ha finalizado su jornada. Revise la mercadería devuelta y acepte o rechace la conciliación.</AlertDescription>
                    </Alert>
                  <div className="grid grid-cols-2 gap-6 p-4 border rounded-md">
                    <div className='space-y-2'>
                        <h4 className='font-semibold text-center'>Sobrante Lleno</h4>
                        <Separator/>
                        <ul className='space-y-1 text-sm'>
                            {Object.entries(pendingReturn.llenos).map(([id, qty]) => qty > 0 && (
                                <li key={id} className="flex justify-between items-center">
                                    <span>{productList.find(p => p.id === id)?.name}</span>
                                    <span className='font-bold'>{qty}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                     <div className='space-y-2'>
                        <h4 className='font-semibold text-center'>Envases Vacíos</h4>
                         <Separator/>
                         <ul className='space-y-1 text-sm'>
                            {Object.entries(pendingReturn.vacios).map(([id, qty]) => qty > 0 && (
                                <li key={id} className="flex justify-between items-center">
                                    <span>{productList.find(p => p.id === id)?.name} (Vacío)</span>
                                    <span className='font-bold'>{qty}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                  </div>
                  <div className='flex gap-4'>
                      <Button onClick={handleAcceptReturn} className='w-full'><ThumbsUp className='mr-2 h-4 w-4'/>Aceptar Devolución y Validar</Button>
                      <Button onClick={handleRejectReturn} variant='destructive' className='w-full'><ThumbsDown className='mr-2 h-4 w-4'/>Rechazar</Button>
                  </div>
                </div>
              ) : (
                <Alert>
                    <CheckCircle className="h-4 w-4" />
                    <AlertTitle>No hay devoluciones pendientes</AlertTitle>
                    <AlertDescription>Actualmente no hay ninguna devolución de Reparto pendiente de ser aprobada.</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

    