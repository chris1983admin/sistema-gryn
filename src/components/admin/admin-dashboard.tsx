
'use client';

import { useState } from 'react';
import { AlertTriangle, Bot, Building, FileText, GanttChartSquare, Package, Trash2, Edit, UserCheck, UserPlus, UserX, Users, Warehouse, Loader2, Save, Truck, UsersRound, Milestone, Container, MapPinned, ListTodo, FileWarning, CheckCircle, BarChart, Eye, EyeOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DiscrepancyAnalyzer } from './discrepancy-analyzer';
import { AddClientForm, ClientFormValues } from './add-client-form';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Badge } from '../ui/badge';
import { useToast } from '@/hooks/use-toast';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '../ui/alert-dialog';
import { useAuth, type InventoryItem, type DeliveryRecord } from '@/contexts/auth-context';
import { Separator } from '../ui/separator';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { HistoryLog } from '../shared/history-log';
import { RouteSheetGenerator } from './route-sheet-generator';
import { Progress } from '../ui/progress';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { RouteFollowUp } from './route-follow-up';
import { ReportingDashboard } from './reporting-dashboard';
import { DataExporter } from './data-exporter';

const productMap: { [key: string]: string } = {
    'bidon20L': 'Bidón 20L',
    'bidon10L': 'Bidón 10L',
    'sifonSoda': 'Sifón de Soda',
    'cajonSoda': 'Cajón p/soda',
};

const productIds = ['bidon20L', 'bidon10L', 'sifonSoda', 'cajonSoda'] as const;


/**
 * Panel de control principal para el rol de Administración.
 * Muestra resúmenes, alertas y herramientas para la gestión.
 */
export function AdminDashboard() {
  const { toast } = useToast();
  const { clients, setClients, despachoInventory, setDespachoInventory, repartoInventory, setRepartoInventory, history, logHistory, routeSheet, setRouteSheet, lastShipment, setLastShipment, pendingReturn, setPendingReturn, discrepancyReport, setDiscrepancyReport, historyRouteSheets, setHistoryRouteSheets } = useAuth();
  
  // Estado para alternar visibilidad
  const [isStockVisible, setStockVisible] = useState(true);
  const [isHistoryVisible, setHistoryVisible] = useState(true);
  const [isFollowUpVisible, setFollowUpVisible] = useState(true);
  const [isReportingVisible, setReportingVisible] = useState(true);
  const [isClientMgmtVisible, setClientMgmtVisible] = useState(true);
  const [isToolsVisible, setToolsVisible] = useState(true);
  
  // Estado para la gestión de clientes
  const [isClientDialogOpen, setClientDialogOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientFormValues | null>(null);

  // Estado para la gestión de stock
  const [isStockEditDialogOpen, setStockEditDialogOpen] = useState(false);
  const [editingStockItem, setEditingStockItem] = useState<{ item: InventoryItem; type: 'despacho' | 'reparto' } | null>(null);
  const [newStockValue, setNewStockValue] = useState(0);

  // Estado para la edición de contenedores
  const [isContainerEditDialogOpen, setContainerEditDialogOpen] = useState(false);
  const [editingContainersClient, setEditingContainersClient] = useState<ClientFormValues | null>(null);
  const [containerValues, setContainerValues] = useState<DeliveryRecord>({});

  const activeClients = clients.filter(c => c.estado === 'Activo').length;
  const inactiveClients = clients.filter(c => c.estado === 'Inactivo').length;

  const totalDespachoUnits = despachoInventory.reduce((sum, item) => sum + item.stock, 0);
  const totalRepartoUnits = repartoInventory.reduce((sum, item) => sum + item.stock, 0);

  // Progreso y estado de la hoja de ruta
  const completedDeliveries = routeSheet.filter(entry => entry.deliveryStatus !== 'pending').length;
  const totalDeliveries = routeSheet.length;
  const routeCompletionPercentage = totalDeliveries > 0 ? (completedDeliveries / totalDeliveries) * 100 : 0;
  
  const isRouteFinished = totalDeliveries > 0 && completedDeliveries === totalDeliveries;
  
  const hasDiscrepancy = !!discrepancyReport;
  const conciliationIsPending = isRouteFinished && !!pendingReturn;

  // --- Gestión de Clientes ---
  const handleClientSubmit = async (clientData: ClientFormValues) => {
    if (editingClient) {
        const updatedClients = clients.map(c => c.id === clientData.id ? clientData : c);
        await setClients(updatedClients);
        await logHistory('Cliente Actualizado', `Se modificaron los datos de ${clientData.nombre} ${clientData.apellido}.`);
        toast({ title: "Cliente actualizado", description: `Los datos de ${clientData.nombre} ${clientData.apellido} han sido actualizados.` });
    } else {
        const newClient = { ...clientData, id: Date.now() }; 
        await setClients([...clients, newClient]);
        await logHistory('Nuevo Cliente', `Se registró a ${clientData.nombre} ${clientData.apellido}.`);
        toast({ title: "Cliente agregado", description: `El cliente ${clientData.nombre} ${clientData.apellido} ha sido registrado.` });
    }
    setClientDialogOpen(false);
    setEditingClient(null);
  };
  
  const handleToggleClientStatus = async (clientId: number) => {
    let updatedClientName = '';
    let newStatus = '';
    
    const newClients = clients.map(client => {
      if (client.id === clientId) {
        const updatedClient = { ...client, estado: client.estado === 'Activo' ? 'Inactivo' : 'Activo' as 'Activo' | 'Inactivo' };
        updatedClientName = `${updatedClient.nombre} ${updatedClient.apellido}`;
        newStatus = updatedClient.estado;
        return updatedClient;
      }
      return client;
    });

    await setClients(newClients);

    if (updatedClientName) {
        await logHistory('Cambio Estado Cliente', `El cliente ${updatedClientName} ahora está ${newStatus}.`);
        toast({
            title: 'Estado de cliente actualizado',
            description: `El cliente ${updatedClientName} ahora está ${newStatus}.`,
        });
    }
  }

  const handleEditClick = (client: ClientFormValues) => {
    setEditingClient(client);
    setClientDialogOpen(true);
  }

  const handleDeleteClient = async (clientId: number) => {
    const clientToDelete = clients.find(c => c.id === clientId);
    const updatedClients = clients.filter(c => c.id !== clientId);
    await setClients(updatedClients);
    if(clientToDelete) {
        await logHistory('Cliente Eliminado', `Se eliminó a ${clientToDelete.nombre} ${clientToDelete.apellido}.`);
        toast({
            title: 'Cliente eliminado',
            description: `El cliente ${clientToDelete.nombre} ${clientToDelete.apellido} ha sido eliminado.`,
            variant: 'destructive'
        });
    }
  }
  
  const openNewClientDialog = () => {
      setEditingClient(null);
      setClientDialogOpen(true);
  }

  
  // --- gestión de stock ---
  const handleEditStockClick = (item: InventoryItem, type: 'despacho' | 'reparto') => {
    setEditingStockItem({ item, type });
    setNewStockValue(item.stock);
    setStockEditDialogOpen(true);
  };
  
  const handleSaveStock = async () => {
      if (!editingStockItem) return;

      const { item, type } = editingStockItem;
      const stockSetter = type === 'despacho' ? setDespachoInventory : setRepartoInventory;
      const currentInventory = type === 'despacho' ? despachoInventory : repartoInventory;
      const stockName = type === 'despacho' ? 'Despacho' : 'Vehículo';

      const updatedInventory = currentInventory.map(invItem => 
        invItem.id === item.id ? { ...invItem, stock: newStockValue } : invItem
      );
      await stockSetter(updatedInventory);

      await logHistory(`Edición de Stock en ${stockName}`, `El stock de ${item.name} cambió de ${item.stock} a ${newStockValue}.`);
      toast({
          title: 'Stock Actualizado',
          description: `El stock de ${item.name} en ${stockName} ha sido actualizado a ${newStockValue}.`
      });

      setStockEditDialogOpen(false);
      setEditingStockItem(null);
  };
  
  const handleDeleteStock = async (item: InventoryItem, type: 'despacho' | 'reparto') => {
      const stockSetter = type === 'despacho' ? setDespachoInventory : setRepartoInventory;
      const currentInventory = type === 'despacho' ? despachoInventory : repartoInventory;
      const stockName = type === 'despacho' ? 'Despacho' : 'Vehículo';

      const updatedInventory = currentInventory.map(invItem => 
        invItem.id === item.id ? { ...invItem, stock: 0 } : invItem
      );
      await stockSetter(updatedInventory);

       await logHistory(`Stock a Cero en ${stockName}`, `El stock de ${item.name} se estableció en 0.`);
       toast({
          title: 'Stock Eliminado',
          description: `El stock de ${item.name} en ${stockName} ha sido puesto a cero.`,
          variant: 'destructive'
      });
  };

  // --- gestión de contenedores ---
  const handleEditContainersClick = (client: ClientFormValues) => {
    setEditingContainersClient(client);
    const initialValues: DeliveryRecord = {};
    productIds.forEach(id => {
        initialValues[id] = client.envasesEnPosesion?.[id] || 0;
    });
    setContainerValues(initialValues);
    setContainerEditDialogOpen(true);
  };

  const handleSaveContainerChanges = async () => {
    if (!editingContainersClient) return;
    
    const updatedClients = clients.map(client => 
        client.id === editingContainersClient.id
            ? { ...client, envasesEnPosesion: containerValues }
            : client
    );
    await setClients(updatedClients);

    const details = productIds.map(id => `${productMap[id]}: ${containerValues[id] || 0}`).join(', ');
    await logHistory('Ajuste Manual de Envases', `Nuevo balance para ${editingContainersClient.apellido}, ${editingContainersClient.nombre}: ${details}`);
    
    toast({
        title: "Balance de Envases Actualizado",
        description: `Se guardó el nuevo balance para ${editingContainersClient.apellido}, ${editingContainersClient.nombre}.`
    });

    setContainerEditDialogOpen(false);
    setEditingContainersClient(null);
  };

  const handleResolveDiscrepancy = async () => {
      // 1. Archivar la hoja de ruta actual para informes históricos
      if (routeSheet && routeSheet.length > 0) {
          const archiveEntry = {
              date: new Date().toISOString(),
              sheet: routeSheet,
          };
          await setHistoryRouteSheets(prev => [...(prev || []), archiveEntry]);
      }
      
      // 2. Borrar todos los datos relacionados con el viaje
      await setDiscrepancyReport(null);
      await setRouteSheet([]);
      await setLastShipment(null);
      await setPendingReturn(null);

      // 3. Registrar y notificar
      await logHistory('Discrepancia Resuelta y Jornada Archivada', 'Un administrador resolvió la discrepancia y archivó la jornada para los reportes.');
      toast({
          title: 'Jornada Archivada',
          description: 'La discrepancia fue resuelta y la jornada actual ha sido archivada.'
      });
  };

  const canAnalyzeDiscrepancy = !!lastShipment && !!routeSheet.length && !!pendingReturn;

  return (
    <div className="container mx-auto">
      <h1 className="text-3xl font-bold mb-6 font-headline">Panel de Administración</h1>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card className="lg:col-span-4">
          <CardHeader className="flex flex-row justify-between items-center">
             <CardTitle>Resumen General</CardTitle>
             <Button variant="ghost" size="icon" onClick={() => setStockVisible(!isStockVisible)}>
                {isStockVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
             </Button>
          </CardHeader>
          {isStockVisible && (
            <CardContent className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
               {/* Stock en Despacho */}
                <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Stock en Despacho</CardTitle>
                    <Warehouse className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{totalDespachoUnits} unidades</div>
                    <p className="text-xs text-muted-foreground mb-4">Total en almacén</p>
                    <Separator />
                    <ul className="space-y-2 mt-4 text-sm">
                        {despachoInventory.filter(item => item.stock > 0).length > 0 ? (
                            despachoInventory.filter(item => item.stock > 0).map(item => (
                                <li key={item.id} className="flex items-center justify-between">
                                    <div>
                                        <span>{item.name}</span>
                                        <span className="font-semibold ml-2 bg-muted px-2 py-0.5 rounded-full text-xs">{item.stock}</span>
                                    </div>
                                    <div className="space-x-1">
                                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEditStockClick(item, 'despacho')}>
                                            <Edit className="h-4 w-4" />
                                        </Button>
                                        <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-7 w-7">
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                            <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
                                            <AlertDialogDescription>
                                                Esta acción pondrá el stock de "{item.name}" en cero. Esta acción no se puede deshacer.
                                            </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                            <AlertDialogAction onClick={() => handleDeleteStock(item, 'despacho')} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </li>
                            ))
                        ) : (
                            <p className="text-muted-foreground text-center">No hay stock.</p>
                        )}
                    </ul>
                </CardContent>
                </Card>

                {/* Stock en Vehículo */}
                <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Stock en Vehículo</CardTitle>
                    <Truck className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{totalRepartoUnits} unidades</div>
                    <p className="text-xs text-muted-foreground mb-4">Total en ruta</p>
                    <Separator />
                    <ul className="space-y-2 mt-4 text-sm">
                        {repartoInventory.filter(item => item.stock > 0).length > 0 ? (
                            repartoInventory.filter(item => item.stock > 0).map(item => (
                                <li key={item.id} className="flex justify-between items-center">
                                    <div>
                                        <span>{item.name}</span>
                                        <span className="font-semibold ml-2 bg-muted px-2 py-0.5 rounded-full text-xs">{item.stock}</span>
                                    </div>
                                    <div className="space-x-1">
                                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEditStockClick(item, 'reparto')}>
                                            <Edit className="h-4 w-4" />
                                        </Button>
                                        <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon" className="h-7 w-7">
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                            <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
                                            <AlertDialogDescription>
                                                Esta acción pondrá el stock de "{item.name}" en cero. Esta acción no se puede deshacer.
                                            </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                            <AlertDialogAction onClick={() => handleDeleteStock(item, 'reparto')} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </li>
                            ))
                        ) : (
                            <p className="text-muted-foreground text-center">No hay stock.</p>
                        )}
                    </ul>
                </CardContent>
                </Card>

                {/* Progreso de la ruta */}
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Estado de la Ruta</CardTitle>
                        <Milestone className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        {totalDeliveries > 0 ? (
                            <>
                                <div className="text-2xl font-bold">{routeCompletionPercentage.toFixed(0)}%</div>
                                <p className="text-xs text-muted-foreground mb-2">
                                {completedDeliveries} de {totalDeliveries} entregas {isRouteFinished ? 'realizadas' : 'en progreso'}
                                </p>
                                <Progress value={routeCompletionPercentage} aria-label={`${routeCompletionPercentage.toFixed(0)}% completado`} />
                            </>
                        ) : (
                            <>
                                <div className="text-2xl font-bold">Sin Ruta</div>
                                <p className="text-xs text-muted-foreground">Genere una hoja de ruta para comenzar.</p>
                            </>
                        )}
                    </CardContent>
                </Card>

                {/* Alerta de Discrepancia */}
                <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Estado de Inventario</CardTitle>
                    <AlertTriangle className={`h-4 w-4 ${hasDiscrepancy || conciliationIsPending ? 'text-destructive' : 'text-green-500'}`} />
                </CardHeader>
                <CardContent>
                    <div className={`text-2xl font-bold ${hasDiscrepancy || conciliationIsPending ? 'text-destructive' : 'text-green-500'}`}>
                        {hasDiscrepancy ? 'Discrepancia Detectada' : (conciliationIsPending ? 'Requiere Conciliación' : 'Todo en Orden')}
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {hasDiscrepancy ? 'Se detectó un error. Revise y resuelva.' : (conciliationIsPending ? 'Reparto finalizó. Despacho debe validar.' : 'Sin jornadas pendientes de revisión.')}
                    </p>
                </CardContent>
                </Card>
            </CardContent>
          )}
        </Card>
        
        {/* Dialog para editar Stock */}
        <Dialog open={isStockEditDialogOpen} onOpenChange={setStockEditDialogOpen}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Editar Stock: {editingStockItem?.item.name}</DialogTitle>
                    <DialogDescription>
                        Modifique la cantidad de stock para este producto en {editingStockItem?.type === 'despacho' ? 'Despacho' : 'Vehículo'}.
                    </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                    <Label htmlFor="stock-value" className="mb-2 block">Nueva Cantidad</Label>
                    <Input 
                        id="stock-value"
                        type="number"
                        value={newStockValue}
                        onChange={(e) => setNewStockValue(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    />
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setStockEditDialogOpen(false)}>Cancelar</Button>
                    <Button onClick={handleSaveStock}><Save className="mr-2 h-4 w-4" />Guardar Cambios</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        {/* Dialog para editar Envases en Posesión */}
        <Dialog open={isContainerEditDialogOpen} onOpenChange={setContainerEditDialogOpen}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Editar Envases en Posesión</DialogTitle>
                    <DialogDescription>
                        Ajuste manual del balance de envases para {editingContainersClient?.apellido}, {editingContainersClient?.nombre}.
                    </DialogDescription>
                </DialogHeader>
                <div className="py-4 space-y-4">
                    {productIds.map(id => (
                        <div key={id} className="flex items-center justify-between">
                            <Label htmlFor={`container-${id}`}>{productMap[id]}</Label>
                            <Input 
                                id={`container-${id}`}
                                type="number"
                                className="w-24"
                                value={containerValues[id] || 0}
                                onChange={(e) => setContainerValues(prev => ({
                                    ...prev,
                                    [id]: Math.max(0, parseInt(e.target.value, 10) || 0)
                                }))}
                            />
                        </div>
                    ))}
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => setContainerEditDialogOpen(false)}>Cancelar</Button>
                    <Button onClick={handleSaveContainerChanges}><Save className="mr-2 h-4 w-4" />Guardar Cambios</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row justify-between items-center">
                <CardTitle className="flex items-center gap-2"><ListTodo className="h-5 w-5"/> Historial General de Movimientos</CardTitle>
                <Button variant="ghost" size="icon" onClick={() => setHistoryVisible(!isHistoryVisible)}>
                    {isHistoryVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
            </CardHeader>
            {isHistoryVisible && <CardContent><HistoryLog history={history} title="" /></CardContent>}
        </Card>

        <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row justify-between items-center">
                <CardTitle className="flex items-center gap-2"><MapPinned className="h-5 w-5"/> Seguimiento de Ruta</CardTitle>
                <Button variant="ghost" size="icon" onClick={() => setFollowUpVisible(!isFollowUpVisible)}>
                    {isFollowUpVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
            </CardHeader>
            {isFollowUpVisible && <CardContent><RouteFollowUp /></CardContent>}
        </Card>
        
        <Card className="lg:col-span-4">
             <CardHeader className="flex flex-row justify-between items-center">
                <CardTitle className="flex items-center gap-2"><BarChart className="h-5 w-5"/> Analítica de Reparto</CardTitle>
                <Button variant="ghost" size="icon" onClick={() => setReportingVisible(!isReportingVisible)}>
                    {isReportingVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
            </CardHeader>
            {isReportingVisible && <CardContent><ReportingDashboard /></CardContent>}
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader className="flex flex-row justify-between items-center">
            <div >
                <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                <span>Gestión de Clientes</span>
                </CardTitle>
                <CardDescription>
                Añada, edite o gestione los clientes del sistema.
                </CardDescription>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setClientMgmtVisible(!isClientMgmtVisible)}>
                {isClientMgmtVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </CardHeader>
          {isClientMgmtVisible && (
            <CardContent>
                <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                    <div className="flex gap-6 text-center">
                        <div>
                            <p className="text-2xl font-bold">{clients.length}</p>
                            <p className="text-xs text-muted-foreground">Total</p>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-green-600">{activeClients}</p>
                            <p className="text-xs text-muted-foreground">Activos</p>
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-destructive">{inactiveClients}</p>
                            <p className="text-xs text-muted-foreground">Inactivos</p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Dialog open={isClientDialogOpen} onOpenChange={(isOpen) => { setClientDialogOpen(isOpen); if (!isOpen) setEditingClient(null); }}>
                        <Button onClick={openNewClientDialog}>
                            <UserPlus className="mr-2 h-4 w-4" />
                            Nuevo Cliente
                        </Button>
                        <DialogContent className="sm:max-w-[625px]">
                            <DialogHeader>
                            <DialogTitle>{editingClient ? 'Editar Cliente' : 'Agregar Nuevo Cliente'}</DialogTitle>
                            <DialogDescription>
                                {editingClient ? 'Modifique los datos del cliente.' : 'Complete el formulario para registrar un nuevo cliente.'}
                            </DialogDescription>
                            </DialogHeader>
                            <AddClientForm onSubmit={handleClientSubmit} clientToEdit={editingClient} />
                        </DialogContent>
                        </Dialog>
                    </div>
                </div>

                <div className="mt-6 border rounded-lg">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Cliente</TableHead>
                                <TableHead>Contacto</TableHead>
                                <TableHead>Envases en Posesión</TableHead>
                                <TableHead>Estado</TableHead>
                                <TableHead className="text-right">Acciones</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {clients.map((client) => {
                                const totalEnvases = Object.values(client.envasesEnPosesion || {}).reduce((acc, count) => acc + count, 0);
                                const envasesDetalle = Object.entries(client.envasesEnPosesion || {})
                                    .filter(([, qty]) => qty > 0)
                                    .map(([id, qty]) => ({ name: productMap[id] || id, qty }));

                                return (
                                    <TableRow key={client.id}>
                                        <TableCell>
                                            <div className="font-medium flex items-center gap-2">
                                                <span>{client.apellido}, {client.nombre}</span>
                                                {client.esEmpresa && <Badge variant="secondary" className="flex items-center gap-1"><Building className="h-3 w-3" />Empresa</Badge>}
                                            </div>
                                            <div className="text-sm text-muted-foreground">{client.direccion}</div>
                                        </TableCell>
                                        <TableCell>
                                            <div>{client.telefono}</div>
                                            <div className="text-sm text-muted-foreground">{client.dni}</div>
                                        </TableCell>
                                        <TableCell>
                                            <Popover>
                                                <PopoverTrigger asChild>
                                                    <Badge variant="outline" className="flex items-center gap-1.5 cursor-pointer">
                                                        <Container className="h-3 w-3" />
                                                        {totalEnvases}
                                                    </Badge>
                                                </PopoverTrigger>
                                                {envasesDetalle.length > 0 && (
                                                    <PopoverContent className="w-auto p-2">
                                                        <div className='space-y-1'>
                                                            <h4 className="font-medium text-sm mb-2 text-center">Detalle de Envases</h4>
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
                                            <Badge variant={client.estado === 'Activo' ? 'default' : 'destructive'} className={`${client.estado === 'Activo' ? 'bg-green-600' : ''}`}>{client.estado}</Badge>
                                        </TableCell>
                                        <TableCell className="text-right space-x-1">
                                            <Button variant="ghost" size="icon" onClick={() => handleToggleClientStatus(client.id!)}>
                                                {client.estado === 'Activo' ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                                                <span className="sr-only">Cambiar estado</span>
                                            </Button>
                                            <Button variant="ghost" size="icon" onClick={() => handleEditContainersClick(client)}>
                                                <Container className="h-4 w-4" />
                                                <span className="sr-only">Editar Envases</span>
                                            </Button>
                                            <Button variant="ghost" size="icon" onClick={() => handleEditClick(client)}>
                                                <Edit className="h-4 w-4" />
                                                <span className="sr-only">Editar</span>
                                            </Button>
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="ghost" size="icon">
                                                        <Trash2 className="h-4 w-4 text-destructive" />
                                                        <span className="sr-only">Eliminar</span>
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>¿Está seguro?</AlertDialogTitle>
                                                        <AlertDialogDescription>
                                                            Esta acción no se puede deshacer. Esto eliminará permanentemente al cliente y sus datos asociados del sistema.
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => handleDeleteClient(client.id!)} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
          )}
        </Card>
        
        <Card className="lg:col-span-4">
             <CardHeader className="flex flex-row justify-between items-center">
                <CardTitle>Herramientas de Ruta y Análisis</CardTitle>
                <Button variant="ghost" size="icon" onClick={() => setToolsVisible(!isToolsVisible)}>
                    {isToolsVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
            </CardHeader>
            {isToolsVisible && (
                <CardContent className="grid lg:grid-cols-2 gap-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                        <FileText className="h-5 w-5" />
                        <span>Generar Hoja de Ruta</span>
                        </CardTitle>
                        <CardDescription>
                        Seleccione los clientes y asigne pedidos para la ruta de Reparto.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <RouteSheetGenerator />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                        <Bot className="h-5 w-5" />
                        <span>Análisis y Exportación</span>
                        </CardTitle>
                        <CardDescription>
                        Utilice IA para analizar discrepancias y exporte todos los datos del sistema.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {hasDiscrepancy && discrepancyReport && (
                            <Alert variant="destructive" className="mb-4">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <FileWarning className="h-4 w-4" />
                                        <AlertTitle>¡Discrepancia en Conciliación!</AlertTitle>
                                    </div>
                                    <Button size="sm" onClick={handleResolveDiscrepancy}>
                                        <CheckCircle className="mr-2 h-4 w-4" />
                                        Marcar como Resuelta
                                    </Button>
                                </div>
                                <AlertDescription className="mt-3">
                                    <ul className="list-disc pl-5 mt-2">
                                        {discrepancyReport.items.map(item => (
                                            <li key={item.id}>
                                                <span className='font-semibold'>{item.name}:</span> Faltan/sobran <span className='font-bold'>{Math.abs(item.difference)}</span> unidad(es). Se esperaban {item.expected}, se declararon {item.actual}.
                                            </li>
                                        ))}
                                    </ul>
                                </AlertDescription>
                            </Alert>
                        )}

                        {canAnalyzeDiscrepancy ? (
                            <>
                                {!hasDiscrepancy && !!pendingReturn && (
                                    <Alert variant="destructive" className="mb-4">
                                        <AlertTriangle className="h-4 w-4" />
                                        <AlertTitle>¡Conciliación Pendiente!</AlertTitle>
                                        <AlertDescription>
                                            La jornada de Reparto ha finalizado. Despacho debe validar la conciliación. Puede usar el analizador de IA para una auditoría detallada.
                                        </AlertDescription>
                                    </Alert>
                                )}
                                <DiscrepancyAnalyzer />
                            </>
                        ) : (
                            <Alert>
                                <Bot className="h-4 w-4" />
                                <AlertTitle>Análisis de IA</AlertTitle>
                                <AlertDescription>
                                    No hay ninguna jornada de reparto pendiente de conciliación.
                                </AlertDescription>
                            </Alert>
                        )}
                        <Separator className="my-4" />
                        <DataExporter />
                    </CardContent>
                </Card>
                </CardContent>
            )}
        </Card>
      </div>
    </div>
  );
}
