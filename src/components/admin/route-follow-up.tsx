'use client';

import { useAuth } from "@/contexts/auth-context";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { ListTodo, PackageCheck, UserRoundX, Home, XCircle } from "lucide-react";
import { Badge } from "../ui/badge";
import { cn } from "@/lib/utils";
import type { DeliveryStatus } from "../reparto/reparto-dashboard";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";

const statusConfig: Partial<Record<DeliveryStatus, { text: string; icon: React.FC<any>, badgeClass: string }>> = {
    not_home: { text: 'No Estaba', icon: Home, badgeClass: 'bg-yellow-500/80 text-yellow-foreground' },
    declined: { text: 'Rechazado', icon: UserRoundX, badgeClass: 'bg-orange-500/80 text-orange-foreground' },
    failed: { text: 'Fallido', icon: XCircle, badgeClass: 'bg-red-500/80 text-red-foreground' },
};


export function RouteFollowUp() {
    const { routeSheet } = useAuth();

    const pendingClients = routeSheet.filter(
        (entry) => entry.deliveryStatus !== 'pending' && entry.deliveryStatus !== 'delivered'
    );
    
    if(routeSheet.length === 0) {
        return (
             <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><ListTodo className="h-5 w-5" /> Seguimiento de Ruta</CardTitle>
                    <CardDescription>Resumen de entregas que requieren atención.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="flex flex-col items-center justify-center h-40 text-center text-muted-foreground p-8">
                        <PackageCheck className="h-12 w-12 mb-4" />
                        <p>No hay una hoja de ruta activa.</p>
                        <p className="text-sm">Genere una nueva hoja de ruta para comenzar el seguimiento.</p>
                    </div>
                </CardContent>
            </Card>
        )
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><ListTodo className="h-5 w-5" /> Seguimiento de Ruta</CardTitle>
                <CardDescription>Resumen de entregas que requieren atención para futuras acciones.</CardDescription>
            </CardHeader>
            <CardContent>
                {pendingClients.length > 0 ? (
                    <div className="border rounded-md">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Cliente</TableHead>
                                    <TableHead>Estado</TableHead>
                                    <TableHead>Notas del Repartidor</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {pendingClients.map((client) => {
                                    const statusInfo = statusConfig[client.deliveryStatus];
                                    if (!statusInfo) return null;

                                    return (
                                        <TableRow key={client.clientId}>
                                            <TableCell>
                                                <div className="font-medium">{client.client}</div>
                                                <div className="text-xs text-muted-foreground">{client.address}</div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className={cn("flex items-center gap-1.5", statusInfo.badgeClass)}>
                                                    <statusInfo.icon className="h-3 w-3" />
                                                    {statusInfo.text}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <TooltipProvider>
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <p className="truncate max-w-xs">{client.deliveryNotes || '-'}</p>
                                                        </TooltipTrigger>
                                                        {client.deliveryNotes &&
                                                            <TooltipContent>
                                                                <p>{client.deliveryNotes}</p>
                                                            </TooltipContent>
                                                        }
                                                    </Tooltip>
                                                </TooltipProvider>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center h-40 text-center text-muted-foreground p-8">
                        <PackageCheck className="h-12 w-12 mb-4" />
                        <p>¡Todo en orden!</p>
                        <p className="text-sm">No hay entregas pendientes o fallidas que requieran atención.</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
