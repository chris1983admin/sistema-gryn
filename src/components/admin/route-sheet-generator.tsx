
'use client';

import { useMemo, useState } from 'react';
import { useAuth, type ClientFormValues } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '../ui/scroll-area';
import { GanttChartSquare, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { Separator } from '../ui/separator';
import { Badge } from '../ui/badge';
import type { DeliveryRecord, DeliveryStatus } from '../reparto/reparto-dashboard';


export type RouteSheetEntry = {
    clientId: number;
    client: string;
    address: string;
    zona: string;
    barrio: string;
    telefono: string;
    clientStatus: 'Activo' | 'Inactivo';
    deliveryStatus: DeliveryStatus;
    deliveryNotes?: string;
    deliveredItems: DeliveryRecord;
    emptyContainersReturned: DeliveryRecord;
    envasesEnPosesion: DeliveryRecord;
    deliveryDate: string; // ISO Date String
}

type SelectedClient = {
    clientId: number;
    client: string;
    address: string;
    status: 'Activo' | 'Inactivo';
}

export function RouteSheetGenerator() {
    const { clients, setRouteSheet, logHistory, routeSheet: currentRouteSheet } = useAuth();
    const { toast } = useToast();

    const [selectedZones, setSelectedZones] = useState<string[]>([]);
    const [selectedClients, setSelectedClients] = useState<SelectedClient[]>([]);
    const [orders, setOrders] = useState<Record<number, string>>({});

    const allZones = useMemo(() => [...new Set(clients.map(c => c.zona))].sort((a, b) => parseInt(a) - parseInt(b)), [clients]);

    const filteredClients = useMemo(() => {
        if (selectedZones.length === 0) {
            return clients;
        }
        return clients.filter(c => selectedZones.includes(c.zona));
    }, [clients, selectedZones]);

    const handleZoneSelection = (zone: string) => {
        setSelectedZones(prev => 
            prev.includes(zone) ? prev.filter(z => z !== zone) : [...prev, zone]
        );
        // Deselect clients that are not in the new zone selection
        setSelectedClients(prev => prev.filter(sc => {
            const client = clients.find(c => c.id === sc.clientId);
            const newSelectedZones = selectedZones.includes(zone) ? selectedZones.filter(z => z !== zone) : [...selectedZones, zone];
            return client && (newSelectedZones.length === 0 || newSelectedZones.includes(client.zona));
        }));
    };

    const handleClientSelection = (client: ClientFormValues, isSelected: boolean) => {
        const clientData: SelectedClient = {
            clientId: client.id!,
            client: `${client.nombre} ${client.apellido}`,
            address: client.direccion,
            status: client.estado,
        };

        if (isSelected) {
            setSelectedClients(prev => [...prev, clientData]);
        } else {
            setSelectedClients(prev => prev.filter(c => c.clientId !== client.id));
            setOrders(prev => {
                const newOrders = { ...prev };
                delete newOrders[client.id!];
                return newOrders;
            });
        }
    };
    
    const handleSelectAll = (selectAll: boolean) => {
        if (selectAll) {
            const newSelectedClients = filteredClients.map(client => ({
                clientId: client.id!,
                client: `${client.nombre} ${client.apellido}`,
                address: client.direccion,
                status: client.estado,
            }));
            setSelectedClients(newSelectedClients);
        } else {
            setSelectedClients([]);
            setOrders({});
        }
    };


    const handleOrderChange = (clientId: number, order: string) => {
        setOrders(prev => ({ ...prev, [clientId]: order }));
    };

    const normalizeString = (str: string) => {
        return str.trim().toLowerCase().replace(/\s+/g, ' ');
    }

    const handleSubmit = async () => {
        if (selectedClients.length === 0) {
            toast({
                title: 'No hay clientes seleccionados',
                description: 'Por favor, seleccione al menos un cliente para generar la hoja de ruta.',
                variant: 'destructive',
            });
            return;
        }

        const clientsForSheet = selectedClients.map(sc => clients.find(c => c.id === sc.clientId)).filter(Boolean) as ClientFormValues[];

        const activeClients = clientsForSheet.filter(c => c.estado === 'Activo');
        const inactiveClients = clientsForSheet.filter(c => c.estado === 'Inactivo');

        const sortClients = (clientList: ClientFormValues[]) => {
            return clientList.sort((a, b) => {
                // Sort by zona (numeric)
                const zonaCompare = parseInt(a.zona) - parseInt(b.zona);
                if (zonaCompare !== 0) return zonaCompare;

                // Sort by barrio (alphabetic)
                const barrioCompare = normalizeString(a.barrio).localeCompare(normalizeString(b.barrio));
                if (barrioCompare !== 0) return barrioCompare;
                
                // Sort by direccion (alphabetic)
                return normalizeString(a.direccion).localeCompare(normalizeString(a.direccion));
            });
        };

        const sortedRoute = [...sortClients(activeClients), ...sortClients(inactiveClients)];

        const newRouteSheet: RouteSheetEntry[] = sortedRoute.map(client => ({
            clientId: client.id!,
            client: `${client.nombre} ${client.apellido}`,
            address: client.direccion,
            zona: client.zona,
            barrio: client.barrio,
            telefono: client.telefono,
            clientStatus: client.estado,
            deliveryStatus: 'pending',
            deliveredItems: {},
            emptyContainersReturned: {},
            envasesEnPosesion: client.envasesEnPosesion || {},
            deliveryDate: '',
        }));

        await setRouteSheet(newRouteSheet);
        await logHistory('Hoja de Ruta Generada', `Se generó una nueva hoja de ruta para ${newRouteSheet.length} clientes.`);
        await logHistory('Nueva Hoja de Ruta', `Recibió una nueva hoja de ruta con ${newRouteSheet.length} entregas.`, 'Reparto');

        toast({
            title: 'Hoja de Ruta Enviada',
            description: `Se ha enviado una nueva hoja de ruta con ${newRouteSheet.length} clientes a Reparto.`,
        });

        // Reset state
        setSelectedClients([]);
        setOrders({});
        setSelectedZones([]);
    };

    const handleClearRouteSheet = async () => {
        await setRouteSheet([]);
        await logHistory('Hoja de Ruta Eliminada', 'La hoja de ruta actual ha sido eliminada.');
        toast({
            title: 'Hoja de Ruta Eliminada',
            description: 'La hoja de ruta ha sido borrada.',
            variant: 'destructive',
        });
    }
    
    const areAllClientsSelected = useMemo(() => {
        if (filteredClients.length === 0) return false;
        return filteredClients.every(fc => selectedClients.some(sc => sc.clientId === fc.id));
    }, [filteredClients, selectedClients]);


    return (
        <div className="space-y-6">
            {currentRouteSheet.length > 0 && (
                 <Alert variant="destructive">
                    <AlertTitle className="flex items-center justify-between">
                       <span>Hoja de Ruta Activa</span>
                       <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleClearRouteSheet}>
                           <Trash2 className="h-4 w-4" />
                       </Button>
                    </AlertTitle>
                    <AlertDescription>
                        Ya existe una hoja de ruta activa con {currentRouteSheet.length} entregas. Generar una nueva la reemplazará.
                    </AlertDescription>
                </Alert>
            )}

            <div>
                <Label className="text-base font-semibold">1. Filtrar por Zonas (Opcional)</Label>
                <div className="flex flex-wrap gap-2 mt-2 p-3 border rounded-md">
                    {allZones.map(zone => (
                        <Button 
                            key={zone} 
                            variant={selectedZones.includes(zone) ? 'default' : 'outline'}
                            onClick={() => handleZoneSelection(zone)}
                            size="sm"
                        >
                            Zona {zone}
                        </Button>
                    ))}
                </div>
            </div>

            <div>
                <Label className="text-base font-semibold">2. Seleccionar Clientes</Label>
                 <div className="mt-2 flex items-center space-x-2 p-2">
                    <Checkbox
                        id="select-all"
                        checked={areAllClientsSelected}
                        onCheckedChange={(checked) => handleSelectAll(!!checked)}
                        disabled={filteredClients.length === 0}
                    />
                    <Label htmlFor="select-all" className='font-normal'>
                        Seleccionar todos los {filteredClients.length > 0 ? filteredClients.length : ''} clientes filtrados
                    </Label>
                </div>
                <ScrollArea className="h-48 mt-1 p-3 border rounded-md">
                    <div className="space-y-3">
                        {filteredClients.map(client => (
                            <div key={client.id} className="flex items-center space-x-3">
                                <Checkbox
                                    id={`client-${client.id}`}
                                    onCheckedChange={(checked) => handleClientSelection(client, !!checked)}
                                    checked={selectedClients.some(sc => sc.clientId === client.id)}
                                />
                                <div className='flex justify-between w-full'>
                                  <Label htmlFor={`client-${client.id}`} className="font-normal">
                                      {client.nombre} {client.apellido} <span className='text-muted-foreground'>({client.direccion})</span>
                                  </Label>
                                  {client.estado === 'Inactivo' && <Badge variant="outline">Inactivo</Badge>}
                                </div>
                            </div>
                        ))}
                         {filteredClients.length === 0 && <p className="text-muted-foreground text-center">No hay clientes en las zonas seleccionadas.</p>}
                    </div>
                </ScrollArea>
            </div>
            
            <Separator />

            <Button onClick={handleSubmit} className="w-full" disabled={selectedClients.length === 0}>
                <GanttChartSquare className="mr-2 h-4 w-4" />
                {currentRouteSheet.length > 0 ? 'Reemplazar y Enviar a Reparto' : 'Generar y Enviar a Reparto'}
            </Button>
        </div>
    );
}
