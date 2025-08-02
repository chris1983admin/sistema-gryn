
'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, Loader2 } from 'lucide-react';

import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';

const productMap: { [key: string]: string } = {
    'bidon20L': 'Bidón 20L',
    'bidon10L': 'Bidón 10L',
    'sifonSoda': 'Sifón de Soda',
    'cajonSoda': 'Cajón p/soda',
};

export function DataExporter() {
    const { 
        clients, 
        historyRouteSheets, 
        discrepancyReport,
        despachoInventory, 
        repartoInventory,
        history,
     } = useAuth();
    const [isLoading, setIsLoading] = useState(false);
    const { toast } = useToast();

    const handleExport = () => {
        setIsLoading(true);

        try {
            const wb = XLSX.utils.book_new();

            // 1. Clientes Sheet
            const clientsData = clients.map(c => ({
                ID: c.id,
                Apellido: c.apellido,
                Nombre: c.nombre,
                'Es Empresa': c.esEmpresa ? 'Sí' : 'No',
                DNI: c.dni,
                Teléfono: c.telefono,
                Dirección: c.direccion,
                Barrio: c.barrio,
                Zona: c.zona,
                Estado: c.estado,
                'Envases en Posesión (Bidón 20L)': c.envasesEnPosesion?.bidon20L || 0,
                'Envases en Posesión (Bidón 10L)': c.envasesEnPosesion?.bidon10L || 0,
                'Envases en Posesión (Sifón Soda)': c.envasesEnPosesion?.sifonSoda || 0,
                'Envases en Posesión (Cajón Soda)': c.envasesEnPosesion?.cajonSoda || 0,
            }));
            const wsClients = XLSX.utils.json_to_sheet(clientsData);
            XLSX.utils.book_append_sheet(wb, wsClients, 'Clientes');
            
            // 2. Reporte de Entregas (Histórico)
            const deliveriesData = historyRouteSheets.flatMap(archive => 
                archive.sheet.map(entry => ({
                    'Fecha Jornada': new Date(archive.date).toLocaleDateString('es-AR'),
                    'Fecha Entrega': entry.deliveryDate ? new Date(entry.deliveryDate).toLocaleString('es-AR') : 'No Registrada',
                    'ID Cliente': entry.clientId,
                    'Cliente': entry.client,
                    'Dirección': entry.address,
                    'Zona': entry.zona,
                    'Barrio': entry.barrio,
                    'Estado Entrega': entry.deliveryStatus,
                    'Notas': entry.deliveryNotes,
                    'Vendido (Bidón 20L)': entry.deliveredItems.bidon20L || 0,
                    'Vendido (Bidón 10L)': entry.deliveredItems.bidon10L || 0,
                    'Vendido (Sifón Soda)': entry.deliveredItems.sifonSoda || 0,
                    'Vendido (Cajón Soda)': entry.deliveredItems.cajonSoda || 0,
                    'Recuperado (Bidón 20L)': entry.emptyContainersReturned.bidon20L || 0,
                    'Recuperado (Bidón 10L)': entry.emptyContainersReturned.bidon10L || 0,
                    'Recuperado (Sifón Soda)': entry.emptyContainersReturned.sifonSoda || 0,
                    'Recuperado (Cajón Soda)': entry.emptyContainersReturned.cajonSoda || 0,
                }))
            );
            const wsDeliveries = XLSX.utils.json_to_sheet(deliveriesData);
            XLSX.utils.book_append_sheet(wb, wsDeliveries, 'Reporte de Entregas');

            // 3. Discrepancia Actual (si existe)
            if (discrepancyReport) {
                const discrepancyData = discrepancyReport.items.map(item => ({
                    'Fecha Reporte': new Date(discrepancyReport.timestamp).toLocaleString('es-AR'),
                    Producto: item.name,
                    'Stock Esperado': item.expected,
                    'Stock Declarado': item.actual,
                    'Diferencia': item.difference
                }));
                 const wsDiscrepancy = XLSX.utils.json_to_sheet(discrepancyData);
                XLSX.utils.book_append_sheet(wb, wsDiscrepancy, 'Discrepancia Actual');
            }
            
            // 4. Inventarios
            const inventoryData = [
                ...despachoInventory.map(item => ({ Ubicación: 'Despacho', Producto: item.name, Stock: item.stock })),
                ...repartoInventory.map(item => ({ Ubicación: 'Vehículo', Producto: item.name, Stock: item.stock })),
            ];
            const wsInventory = XLSX.utils.json_to_sheet(inventoryData);
            XLSX.utils.book_append_sheet(wb, wsInventory, 'Inventarios');

            // 5. Historial General
            const historyData = history.map(h => ({
                Fecha: new Date(h.timestamp).toLocaleString('es-AR'),
                Rol: h.role,
                Acción: h.action,
                Detalles: h.details
            }));
            const wsHistory = XLSX.utils.json_to_sheet(historyData);
            XLSX.utils.book_append_sheet(wb, wsHistory, 'Historial General');

            XLSX.writeFile(wb, 'backup_agua_gryn_control.xlsx');
            
            toast({
                title: "Exportación Exitosa",
                description: "El archivo de backup ha sido descargado."
            });

        } catch (error) {
            console.error("Error exporting data to Excel:", error);
            toast({
                variant: 'destructive',
                title: "Error de Exportación",
                description: "No se pudo generar el archivo de backup."
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Button onClick={handleExport} disabled={isLoading} className="w-full">
            {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
                <Download className="mr-2 h-4 w-4" />
            )}
            Descargar Backup (Excel)
        </Button>
    );
}

