
'use client';


import { useMemo, useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ClipboardList, Scale, Truck, Package, UserPlus, ArrowDownToLine, AlertTriangle, CheckCircle, Loader2, Check, Save, Container, UserRoundX, XCircle, Home, ThumbsUp, Pencil, Flag, DoorClosed } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Separator } from '../ui/separator';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { AddClientForm } from '../admin/add-client-form';
import { useAuth, type InventoryItem, type ClientFormValues } from '@/contexts/auth-context';
import { useToast } from '@/hooks/use-toast';
import { Form, FormControl, FormField, FormItem, FormMessage } from '../ui/form';
import { HistoryLog } from '../shared/history-log';
import type { RouteSheetEntry } from '../admin/route-sheet-generator';
import { Badge } from '../ui/badge';
import { cn } from '@/lib/utils';
import { Progress } from '../ui/progress';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Textarea } from '../ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

export type DeliveryStatus = 'pending' | 'delivered' | 'not_home' | 'declined' | 'failed';

export type DeliveryRecord = {
    [productId: string]: number;
};

const productIds = ['bidon20L', 'bidon10L', 'sifonSoda', 'cajonSoda'] as const;
type Categoria = typeof productIds[number];


const conciliationSchema = z.object(
    Object.fromEntries(
        productIds.map(id => [
            id,
            z.object({
                sobranteLleno: z.coerce.number().min(0).default(0),
            }),
        ])
    ) as Record<Categoria, z.ZodObject<{ sobranteLleno: z.ZodDefault<z.ZodNumber> }>>
);


type ConciliationFormValues = z.infer<typeof conciliationSchema>;

type FieldName = `${Categoria}.sobranteLleno`;

type ConciliationDetail = {
  product: string;
  initial: number;
  sold: number;
  leftover: number;
  total_accounted_for: number;
  difference: number;
};

type DiscrepancyResult = {
    details: ConciliationDetail[];
    isAllGood: boolean;
};

const productList: InventoryItem[] = [
    { id: 'bidon20L', name: 'Bidón 20L', stock: 0 },
    { id: 'bidon10L', name: 'Bidón 10L', stock: 0 },
    { id: 'sifonSoda', name: 'Sifón de Soda', stock: 0 },
    { id: 'cajonSoda', name: 'Cajón p/soda', stock: 0 },
];

const productMap: { [key: string]: string } = {
    'bidon20L': 'Bidón 20L',
    'bidon10L': 'Bidón 10L',
    'sifonSoda': 'Sifón de Soda',
    'cajonSoda': 'Cajón p/soda',
};

const statusConfig: { [key in DeliveryStatus]: { text: string; icon: React.FC<any>, badgeClass: string, lineThrough: boolean } } = {
    pending: { text: 'Pendiente', icon: Package, badgeClass: 'border-gray-500 text-gray-500', lineThrough: false },
    delivered: { text: 'Entregado', icon: CheckCircle, badgeClass: 'bg-green-600 text-white', lineThrough: true },
    not_home: { text: 'No Estaba', icon: Home, badgeClass: 'bg-yellow-500 text-white', lineThrough: true },
    declined: { text: 'Rechazado', icon: UserRoundX, badgeClass: 'bg-orange-500 text-white', lineThrough: true },
    failed: { text: 'Fallido', icon: XCircle, badgeClass: 'bg-red-600 text-white', lineThrough: true },
};


export function RepartoDashboard() {
  const { repartoInventory, setRepartoInventory, setClients, lastShipment, setLastShipment, clients, pendingReturn, setPendingReturn, history, logHistory, routeSheet, setRouteSheet } = useAuth();
  const [conciliationResult, setConciliationResult] = useState<DiscrepancyResult | null>(null);
  const [isClientDialogOpen, setClientDialogOpen] = useState(false);
  const [isDeliveryModalOpen, setDeliveryModalOpen] = useState(false);
  const [isConciliationModalOpen, setConciliationModalOpen] = useState(false);
  const [currentDelivery, setCurrentDelivery] = useState<RouteSheetEntry | null>(null);
  
  // State for delivery modal form
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>('pending');
  const [deliveryData, setDeliveryData] = useState<DeliveryRecord>({});
  const [returnedEmptiesData, setReturnedEmptiesData] = useState<DeliveryRecord>({});
  const [deliveryNotes, setDeliveryNotes] = useState('');

  const { toast } = useToast();

  const form = useForm<ConciliationFormValues>({
    resolver: zodResolver(conciliationSchema),
    defaultValues: productIds.reduce((acc, id) => {
        acc[id] = { sobranteLleno: 0 };
        return acc;
    }, {} as ConciliationFormValues),
  });

  const { totalSold, totalEmptiesReturned, completionPercentage, completedCount, totalCount } = useMemo(() => {
    const sold: DeliveryRecord = {};
    const empties: DeliveryRecord = {};
    
    productIds.forEach(id => {
        sold[id] = 0;
        empties[id] = 0;
    });

    let completedCount = 0;
    routeSheet.forEach(entry => {
        if(entry.deliveryStatus !== 'pending') {
            completedCount++;
        }
        if (entry.deliveryStatus === 'delivered') {
            Object.entries(entry.deliveredItems).forEach(([productId, qty]) => {
                if (sold[productId] !== undefined) {
                    sold[productId] += qty;
                }
            });
        }
        if(entry.deliveryStatus !== 'pending') {
             Object.entries(entry.emptyContainersReturned).forEach(([productId, qty]) => {
                if (empties[productId] !== undefined) {
                    empties[productId] += qty;
                }
            });
        }
    });
    
    const totalDeliveries = routeSheet.length;
    const completionPercentage = totalDeliveries > 0 ? (completedCount / totalDeliveries) * 100 : 0;

    return { totalSold: sold, totalEmptiesReturned: empties, completionPercentage, completedCount, totalCount: totalDeliveries };
  }, [routeSheet]);


  const handleOpenDeliveryModal = (entry: RouteSheetEntry) => {
    setCurrentDelivery(entry);
    setDeliveryStatus(entry.deliveryStatus);
    setDeliveryData(entry.deliveredItems || {});
    setReturnedEmptiesData(entry.emptyContainersReturned || {});
    setDeliveryNotes(entry.deliveryNotes || '');
    setDeliveryModalOpen(true);
  };
  
  const handleSaveDelivery = async () => {
    if (!currentDelivery) return;

    const isSuccessfulDelivery = deliveryStatus === 'delivered';

    const newRouteSheet = routeSheet.map(entry => {
      if (entry.clientId === currentDelivery.clientId) {
        const newBalance = { ...entry.envasesEnPosesion };
        productIds.forEach(id => {
          const delivered = isSuccessfulDelivery ? (deliveryData[id] || 0) : 0;
          const returned = returnedEmptiesData[id] || 0;
          const current = newBalance[id] || 0;
          newBalance[id] = current + delivered - returned;
        });

        return { 
          ...entry, 
          deliveryStatus: deliveryStatus,
          deliveryNotes: deliveryNotes,
          deliveredItems: isSuccessfulDelivery ? deliveryData : {},
          emptyContainersReturned: returnedEmptiesData,
          envasesEnPosesion: newBalance,
          deliveryDate: new Date().toISOString(),
        };
      }
      return entry;
    });
    await setRouteSheet(newRouteSheet);

    // Update client's container balance in the main clients list
    const updatedClients = clients.map(client => {
      if (client.id === currentDelivery.clientId) {
        const newBalance = { ...client.envasesEnPosesion };
        productIds.forEach(id => {
          const delivered = isSuccessfulDelivery ? (deliveryData[id] || 0) : 0;
          const returned = returnedEmptiesData[id] || 0;
          const current = newBalance[id] || 0;
          newBalance[id] = current + delivered - returned;
        });
        return { ...client, envasesEnPosesion: newBalance };
      }
      return client;
    });
    await setClients(updatedClients);
    
    // Update vehicle stock only if it was a successful delivery
    if (isSuccessfulDelivery) {
        const newInventory = [...repartoInventory];
        Object.entries(deliveryData).forEach(([productId, quantity]) => {
            const itemIndex = newInventory.findIndex(item => item.id === productId);
            if (itemIndex > -1) {
                newInventory[itemIndex].stock -= quantity;
            }
        });
        await setRepartoInventory(newInventory);
    }

    toast({
      title: "Visita Registrada",
      description: `Se guardó el estado de la visita para ${currentDelivery.client}.`
    });

    setDeliveryModalOpen(false);
    setCurrentDelivery(null);
  };

  const handleDeliveryDataChange = (productId: string, value: number) => {
    const currentStock = repartoInventory.find(item => item.id === productId)?.stock ?? 0;
    const newValue = Math.max(0, Math.min(value, currentStock));
    setDeliveryData(prev => ({ ...prev, [productId]: newValue }));
  };

  const handleReturnedEmptiesChange = (productId: string, value: number) => {
    const newValue = Math.max(0, value);
    setReturnedEmptiesData(prev => ({...prev, [productId]: newValue}));
  }

  const onSubmitConciliation = async (data: ConciliationFormValues) => {
    
    // Automatically mark all 'pending' deliveries as 'failed'
    const finalRouteSheet = routeSheet.map(entry => {
        if (entry.deliveryStatus === 'pending') {
            return {
                ...entry,
                deliveryStatus: 'failed' as DeliveryStatus,
                deliveryNotes: 'Visita no realizada por finalización de jornada.',
                deliveryDate: new Date().toISOString(),
            };
        }
        return entry.deliveryDate ? entry : { ...entry, deliveryDate: new Date().toISOString() };
    });
    await setRouteSheet(finalRouteSheet);

    const { totalEmptiesReturned: finalEmptiesReturned, totalSold: finalTotalSold } = finalRouteSheet.reduce((acc, entry) => {
        if(entry.deliveryStatus !== 'pending') {
             Object.entries(entry.emptyContainersReturned).forEach(([productId, qty]) => {
                if (acc.totalEmptiesReturned[productId] !== undefined) {
                    acc.totalEmptiesReturned[productId] += qty;
                }
            });
        }
        if (entry.deliveryStatus === 'delivered') {
            Object.entries(entry.deliveredItems).forEach(([productId, qty]) => {
                if (acc.totalSold[productId] !== undefined) {
                    acc.totalSold[productId] += qty;
                }
            });
        }
        return acc;
    }, { 
        totalEmptiesReturned: Object.fromEntries(productIds.map(id => [id, 0])) as DeliveryRecord, 
        totalSold: Object.fromEntries(productIds.map(id => [id, 0])) as DeliveryRecord 
    });


    const llenosDevueltos = productIds.reduce((acc, id) => {
        acc[id] = data[id].sobranteLleno;
        return acc;
    }, {} as Record<string, number>);

    await setPendingReturn({
        llenos: llenosDevueltos,
        vacios: finalEmptiesReturned,
    });
    
    await setRepartoInventory([]);

    const formatDetailsForHistory = (title: string, data: Record<string, number>) => {
        const detailsString = Object.entries(data)
            .filter(([, value]) => value > 0)
            .map(([key, value]) => {
                 const product = productList.find(p => p.id === key);
                 return `${product ? product.name : key}: ${value}`;
            })
            .join(', ');
        return detailsString ? `${title}: ${detailsString}` : '';
    };

    const historyDetails = [
        formatDetailsForHistory('Vendidos', finalTotalSold),
        formatDetailsForHistory('Sobrante', llenosDevueltos),
        formatDetailsForHistory('Vacíos Recibidos', finalEmptiesReturned)
    ].filter(d => d).join('. ');

    await logHistory('Conciliación Enviada a Despacho', historyDetails);
    await logHistory('Jornada Finalizada', 'El repartidor ha enviado la conciliación', 'Administración');

    toast({
        title: "Conciliación Enviada a Despacho",
        description: "Su conciliación fue enviada. Despacho debe aceptarla para finalizar el proceso."
    });
    
    setConciliationResult({ details: [], isAllGood: true }); // Simplified result to just close modal
    setConciliationModalOpen(false);
  };
  
  const handleClientSubmit = async (clientData: ClientFormValues) => {
    const newClient = { ...clientData, id: Date.now() };
    await setClients(prevClients => [...prevClients, newClient]);

    toast({ title: "Cliente agregado", description: `El cliente ${clientData.nombre} ${clientData.apellido} ha sido registrado.` });
    setClientDialogOpen(false);
  };

  const hasStockToConcile = repartoInventory.some(item => item.stock > 0);
  const isLoading = form.formState.isSubmitting;

  const currentVehicleStock = useMemo(() => {
    return productList.map(p => {
        const invItem = repartoInventory.find(item => item.id === p.id);
        return { ...p, stock: invItem?.stock || 0 };
    })
  }, [repartoInventory]);
  
  const isRouteFinished = !!pendingReturn;

  return (
    <div className="container mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold font-headline">Panel de Reparto</h1>
        <Dialog open={isClientDialogOpen} onOpenChange={setClientDialogOpen}>
            <Button onClick={() => setClientDialogOpen(true)} disabled={isRouteFinished}>
                <UserPlus className="mr-2 h-4 w-4" />
                Nuevo Cliente
            </Button>
            <DialogContent className="sm:max-w-[625px]">
            <DialogHeader>
                <DialogTitle>Agregar Nuevo Cliente</DialogTitle>
                <DialogDescription>
                Complete el formulario para registrar un nuevo cliente en la ruta.
                </DialogDescription>
            </DialogHeader>
            <AddClientForm onSubmit={handleClientSubmit} clientToEdit={null} />
            </DialogContent>
        </Dialog>
      </div>

        <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Hoja de Ruta de Hoy</CardTitle>
                  <CardDescription>Clientes y pedidos asignados para la ruta actual.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isRouteFinished ? (
                         <div className="text-center text-green-600 p-8 flex flex-col items-center justify-center h-full">
                            <CheckCircle className="h-16 w-16 mx-auto mb-4" />
                            <p className="font-semibold text-lg">Jornada Finalizada</p>
                            <p className="text-sm">La conciliación fue enviada a Despacho para su aprobación. Espere a que se genere una nueva hoja de ruta.</p>
                        </div>
                    ) : routeSheet.length > 0 ? (
                      <>
                        <div className="mb-4 space-y-2">
                            <p className="text-sm text-muted-foreground">
                                Progreso de Visitas: {completedCount} de {totalCount} clientes visitados.
                            </p>
                            <Progress value={completionPercentage} className="w-full" />
                        </div>
                        <div className='border rounded-md'>
                        <Table>
                            <TableHeader>
                            <TableRow>
                                <TableHead>Cliente</TableHead>
                                <TableHead>Teléfono</TableHead>
                                <TableHead>Envases Cliente</TableHead>
                                <TableHead>Estado</TableHead>
                                <TableHead className="text-right">Acción</TableHead>
                            </TableRow>
                            </TableHeader>
                            <TableBody>
                            {routeSheet.map((entry) => {
                              const totalEnvases = Object.values(entry.envasesEnPosesion || {}).reduce((acc, count) => acc + count, 0);
                              const envasesDetalle = Object.entries(entry.envasesEnPosesion || {})
                                  .filter(([, qty]) => qty > 0)
                                  .map(([id, qty]) => ({ name: productMap[id] || id, qty }));
                              const statusInfo = statusConfig[entry.deliveryStatus] || statusConfig.pending;

                              return (
                                <TableRow key={entry.clientId} className={cn(entry.deliveryStatus !== 'pending' && 'bg-muted/50')}>
                                <TableCell className={cn('font-medium', statusInfo.lineThrough && 'text-muted-foreground line-through')}>
                                    {entry.client}
                                     <p className='text-xs text-muted-foreground font-normal'>{entry.address} ({entry.barrio}, Zona {entry.zona})</p>
                                </TableCell>
                                <TableCell className={cn(statusInfo.lineThrough && 'text-muted-foreground line-through')}>
                                    {entry.telefono}
                                </TableCell>
                                <TableCell>
                                  <Popover>
                                    <PopoverTrigger asChild disabled={totalEnvases === 0}>
                                        <Badge variant="outline" className="flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50">
                                            <Container className="h-3 w-3" />
                                            {totalEnvases}
                                        </Badge>
                                    </PopoverTrigger>
                                     {envasesDetalle.length > 0 && (
                                        <PopoverContent className="w-auto p-2">
                                            <div className='space-y-1'>
                                                <h4 className="font-medium text-sm mb-2 text-center">Envases en Posesión</h4>
                                                {envasesDetalle.map(e => (
                                                    <div key={e.name} className="flex justify-between items-center gap-4 text-xs">
                                                        <span>{e.name}:</span>
                                                        <span className="font-bold">{e.qty}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </PopoverContent>
                                    )}
                                  </Popover>
                                </TableCell>
                                <TableCell>
                                  <Badge variant={'outline'} className={cn('flex items-center gap-1.5', statusInfo.badgeClass)}>
                                    <statusInfo.icon className="h-3 w-3" />
                                    {statusInfo.text}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                    <Button 
                                        size="sm" 
                                        variant={entry.deliveryStatus !== 'pending' ? 'secondary' : 'default'}
                                        onClick={() => handleOpenDeliveryModal(entry)}
                                    >
                                        {entry.deliveryStatus === 'pending' ? 'Registrar Visita' : <Pencil className="mr-2 h-4 w-4" />}
                                        {entry.deliveryStatus !== 'pending' ? 'Editar' : ''}
                                    </Button>
                                </TableCell>
                                </TableRow>
                              )
                            })}
                            </TableBody>
                        </Table>
                        </div>
                      </>
                    ) : (
                        <div className="text-center text-muted-foreground p-8">
                            <ClipboardList className="h-12 w-12 mx-auto mb-4" />
                            <p>No hay hoja de ruta asignada.</p>
                            <p className="text-sm">Administración debe generar una nueva hoja de ruta.</p>
                        </div>
                    )}
                </CardContent>
              </Card>
            </div>
            <div className='space-y-6'>
              <Card>
                <CardHeader>
                  <CardTitle>Stock en Vehículo</CardTitle>
                  <CardDescription>Mercadería disponible para la venta.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-4">
                    {currentVehicleStock.filter(item => item.stock > 0).map((item, index) => (
                      <li key={item.id}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <Package className="h-6 w-6 text-muted-foreground" />
                            <span className="font-medium">{item.name}</span>
                          </div>
                          <span className="text-xl font-bold">{item.stock}</span>
                        </div>
                         {index < currentVehicleStock.filter(item => item.stock > 0).length - 1 && <Separator className="mt-4" />}
                      </li>
                    ))}
                    {currentVehicleStock.every(item => item.stock === 0) && (
                      <p className="text-sm text-muted-foreground text-center">No hay mercadería en el vehículo.</p>
                    )}
                  </ul>
                </CardContent>
              </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className='flex items-center gap-2'><Flag className="h-5 w-5" />Fin de Jornada y Conciliación</CardTitle>
                        <CardDescription>Finalice la ruta para enviar la conciliación de stock a Despacho.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isRouteFinished ? (
                             <Alert variant="default" className='border-green-500'>
                                <CheckCircle className="h-4 w-4 text-green-500" />
                                <AlertTitle>Jornada Finalizada</AlertTitle>
                                <AlertDescription>
                                    La conciliación está pendiente de aprobación por Despacho.
                                </AlertDescription>
                            </Alert>
                        ) : totalCount === 0 ? (
                            <Alert>
                                <AlertTriangle className="h-4 w-4" />
                                <AlertTitle>Hoja de Ruta Vacía</AlertTitle>
                                <AlertDescription>
                                No se puede finalizar la jornada porque no hay una hoja de ruta activa.
                                </AlertDescription>
                            </Alert>
                        ) : (
                            <>
                                {completionPercentage < 100 && (
                                     <Alert variant='destructive'>
                                        <AlertTriangle className="h-4 w-4" />
                                        <AlertTitle>Ruta Incompleta</AlertTitle>
                                        <AlertDescription>
                                        Aún quedan {totalCount - completedCount} clientes pendientes. Se recomienda completar todas las visitas antes de conciliar.
                                        </AlertDescription>
                                    </Alert>
                                )}
                                <Button 
                                    className='w-full mt-4' 
                                    onClick={() => setConciliationModalOpen(true)}
                                >
                                    <DoorClosed className="mr-2 h-4 w-4"/>
                                    Finalizar Ruta y Conciliar
                                </Button>
                            </>
                         )}
                    </CardContent>
                </Card>
                <HistoryLog history={history} title="Historial de Reparto" />
            </div>
        </div>

      
      <Dialog open={isDeliveryModalOpen} onOpenChange={setDeliveryModalOpen}>
        <DialogContent className="sm:max-w-md">
            <DialogHeader>
                <DialogTitle>Registrar Visita: {currentDelivery?.client}</DialogTitle>
                <DialogDescription>
                    {currentDelivery?.address} - {currentDelivery?.telefono}
                </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
                 <div className="space-y-2">
                    <Label>Resultado de la Visita</Label>
                    <Select onValueChange={(value) => setDeliveryStatus(value as DeliveryStatus)} value={deliveryStatus}>
                        <SelectTrigger>
                            <SelectValue placeholder="Seleccione un estado..." />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="delivered"><ThumbsUp className="mr-2 h-4 w-4 text-green-500" />Entrega Exitosa</SelectItem>
                            <SelectItem value="not_home"><Home className="mr-2 h-4 w-4 text-yellow-500" />No Estaba en Casa</SelectItem>
                            <SelectItem value="declined"><UserRoundX className="mr-2 h-4 w-4 text-orange-500" />Cliente Rechazó</SelectItem>
                            <SelectItem value="failed"><XCircle className="mr-2 h-4 w-4 text-red-500" />Visita Fallida</SelectItem>
                        </SelectContent>
                    </Select>
                 </div>
                 
                 {deliveryStatus === 'delivered' && (
                    <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                        <div className="space-y-4">
                            <h4 className="font-semibold text-center">Productos Entregados</h4>
                            {productList.map(product => (
                                <div key={product.id} className="space-y-2">
                                    <Label htmlFor={`delivery-${product.id}`}>{product.name}</Label>
                                    <Input
                                        id={`delivery-${product.id}`}
                                        type="number"
                                        value={deliveryData[product.id] || 0}
                                        onChange={(e) => handleDeliveryDataChange(product.id, parseInt(e.target.value, 10) || 0)}
                                        max={repartoInventory.find(item => item.id === product.id)?.stock ?? 0}
                                        min={0}
                                    />
                                </div>
                            ))}
                        </div>
                         <div className="space-y-4">
                            <h4 className="font-semibold text-center">Envases Vacíos Recuperados</h4>
                            {productList.map(product => (
                                <div key={`returned-${product.id}`} className="space-y-2">
                                    <Label htmlFor={`returned-${product.id}`}>{product.name} (Vacío)</Label>
                                    <Input
                                        id={`returned-${product.id}`}
                                        type="number"
                                        value={returnedEmptiesData[product.id] || 0}
                                        onChange={(e) => handleReturnedEmptiesChange(product.id, parseInt(e.target.value, 10))}
                                        min={0}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                 )}
                 {deliveryStatus !== 'delivered' && (
                    <div className="space-y-2 pt-4 border-t">
                         <h4 className="font-semibold">Envases Vacíos Recuperados</h4>
                         {productList.map(product => (
                            <div key={`returned-${product.id}`} className="flex justify-between items-center">
                                <Label htmlFor={`returned-${product.id}`}>{product.name} (Vacío)</Label>
                                <Input
                                    id={`returned-${product.id}`}
                                    type="number"
                                    className='w-20'
                                    value={returnedEmptiesData[product.id] || 0}
                                    onChange={(e) => handleReturnedEmptiesChange(product.id, parseInt(e.target.value, 10))}
                                    min={0}
                                />
                            </div>
                        ))}
                    </div>
                 )}
                 <div className="space-y-2 pt-4 border-t">
                    <Label htmlFor="delivery-notes">Notas Adicionales</Label>
                    <Textarea
                        id="delivery-notes"
                        placeholder="Ej: Cliente pide pasar los jueves. El timbre no funciona."
                        value={deliveryNotes}
                        onChange={(e) => setDeliveryNotes(e.target.value)}
                    />
                 </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setDeliveryModalOpen(false)}>Cancelar</Button>
                <Button onClick={handleSaveDelivery}><Save className="mr-2 h-4 w-4" /> Guardar Visita</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
      
        <Dialog open={isConciliationModalOpen} onOpenChange={setConciliationModalOpen}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Conciliación de Fin de Ruta</DialogTitle>
                    <DialogDescription>
                        Revise los totales, ingrese el sobrante y envíe la conciliación a Despacho para finalizar.
                    </DialogDescription>
                </DialogHeader>

                {conciliationResult ? (
                     <div className='space-y-4'>
                        <Alert variant={conciliationResult.isAllGood ? 'default' : 'destructive'} className={cn(conciliationResult.isAllGood ? 'border-green-500' : '', 'text-center')}>
                        {conciliationResult.isAllGood ? <CheckCircle className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4"/>}
                            <AlertTitle>{conciliationResult.isAllGood ? 'Conciliación Enviada Correctamente' : 'Discrepancia Detectada'}</AlertTitle>
                        </Alert>
                        <Button onClick={() => setConciliationModalOpen(false)}>Cerrar</Button>
                    </div>
                ) : (
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmitConciliation)} className="space-y-6">
                            <div className="space-y-4">
                                <div className='grid grid-cols-2 gap-4 text-sm'>
                                    <div className='p-3 border rounded-md space-y-2'>
                                        <h4 className='font-semibold text-center'>Total Vendido</h4>
                                        <Separator/>
                                        {Object.entries(totalSold).map(([id, qty]) => qty > 0 && (
                                            <div key={id} className="flex justify-between"><span>{productMap[id]}:</span> <span className='font-bold'>{qty}</span></div>
                                        ))}
                                        {Object.values(totalSold).every(q => q === 0) && <p className='text-muted-foreground text-center'>Sin ventas.</p>}
                                    </div>
                                    <div className='p-3 border rounded-md space-y-2'>
                                        <h4 className='font-semibold text-center'>Total Vacíos Recibidos</h4>
                                        <Separator/>
                                        {Object.entries(totalEmptiesReturned).map(([id, qty]) => qty > 0 && (
                                            <div key={id} className="flex justify-between"><span>{productMap[id]}:</span> <span className='font-bold'>{qty}</span></div>
                                        ))}
                                        {Object.values(totalEmptiesReturned).every(q => q === 0) && <p className='text-muted-foreground text-center'>Sin envases.</p>}
                                    </div>
                                </div>
                                <div className='p-4 border rounded-md space-y-4'>
                                    <h3 className="font-semibold text-center">Sobrante Lleno (Lo que devuelve a Despacho)</h3>
                                    <div className="grid grid-cols-2 gap-4">
                                        {productList.map((item) => (
                                            <FormField
                                                key={item.id}
                                                control={form.control}
                                                name={`${item.id}.sobranteLleno` as FieldName}
                                                render={({ field }) => (
                                                    <FormItem className='space-y-1'>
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
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="button" variant='outline' onClick={() => setConciliationModalOpen(false)}>Cancelar</Button>
                                <Button type="submit" disabled={isLoading}>
                                    {isLoading ? <Loader2 className="animate-spin" /> : <Scale className="mr-2 h-4 w-4"/>}
                                    Enviar Conciliación Final
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                )}
            </DialogContent>
        </Dialog>

    </div>
  );
}
