
'use client';

import { useState, useMemo } from 'react';
import { BarChart, CheckCircle, Home, Package, Truck, UserRoundX, XCircle, CalendarIcon } from 'lucide-react';
import { addDays, format } from 'date-fns';
import { DateRange } from 'react-day-picker';
import { Bar, BarChart as RechartsBarChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/auth-context';
import type { DeliveryStatus } from '../reparto/reparto-dashboard';
import { Button } from '../ui/button';
import { Calendar } from '../ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

const productMap: { [key: string]: string } = {
    'bidon20L': 'Bidón 20L',
    'bidon10L': 'Bidón 10L',
    'sifonSoda': 'Sifón de Soda',
    'cajonSoda': 'Cajón p/soda',
};

const statusConfig: { [key in DeliveryStatus]?: { text: string; icon: React.FC<any>, color: string } } = {
    delivered: { text: 'Entregado', icon: CheckCircle, color: 'hsl(var(--chart-2))' },
    not_home: { text: 'No Estaba', icon: Home, color: 'hsl(var(--chart-4))' },
    declined: { text: 'Rechazado', icon: UserRoundX, color: 'hsl(var(--chart-5))' },
    failed: { text: 'Fallido', icon: XCircle, color: 'hsl(var(--destructive))' },
};


export function ReportingDashboard() {
    const { historyRouteSheets } = useAuth();
    const [dateRange, setDateRange] = useState<DateRange | undefined>({
        from: addDays(new Date(), -7),
        to: new Date(),
    });

    const filteredData = useMemo(() => {
        return historyRouteSheets.filter(entry => {
            const entryDate = new Date(entry.date);
            if (!dateRange?.from) return true;
            const fromDate = new Date(dateRange.from);
            fromDate.setHours(0, 0, 0, 0); // Start of the day
            if (entryDate < fromDate) return false;

            if (dateRange.to) {
                const toDate = new Date(dateRange.to);
                toDate.setHours(23, 59, 59, 999); // End of the day
                return entryDate <= toDate;
            }
            return true;
        }).flatMap(archive => archive.sheet);
    }, [historyRouteSheets, dateRange]);


    const kpis = useMemo(() => {
        const totalDeliveries = filteredData.length;
        const successfulDeliveries = filteredData.filter(d => d.deliveryStatus === 'delivered').length;
        const successRate = totalDeliveries > 0 ? (successfulDeliveries / totalDeliveries) * 100 : 0;
        
        let totalEmpties = 0;
        filteredData.forEach(d => {
            if (d.emptyContainersReturned && typeof d.emptyContainersReturned === 'object') {
                totalEmpties += Object.values(d.emptyContainersReturned as Record<string, number>).reduce((a, b) => a + b, 0);
            }
        });

        return { totalDeliveries, successfulDeliveries, successRate, totalEmpties };
    }, [filteredData]);
    
    const statusDistribution = useMemo(() => {
        const distribution: { [key: string]: { name: string, value: number, fill: string } } = {};
        
        filteredData.forEach(d => {
            const statusInfo = statusConfig[d.deliveryStatus as keyof typeof statusConfig];

            if (statusInfo) {
                if (!distribution[d.deliveryStatus]) {
                    distribution[d.deliveryStatus] = { name: statusInfo.text, value: 0, fill: statusInfo.color };
                }
                distribution[d.deliveryStatus].value += 1;
            }
        });
        return Object.values(distribution);
    }, [filteredData]);

    const deliveryTrend = useMemo(() => {
        const trend: { [key: string]: { name: string, Total: number, Exitosas: number } } = {};
        
        filteredData.forEach(d => {
            const date = format(new Date(d.deliveryDate!), 'yyyy-MM-dd');
            if (!trend[date]) {
                trend[date] = { name: format(new Date(d.deliveryDate!), 'dd/MM'), Total: 0, Exitosas: 0 };
            }
            trend[date].Total += 1;
            if (d.deliveryStatus === 'delivered') {
                trend[date].Exitosas += 1;
            }
        });
        return Object.values(trend).sort((a,b) => a.name.localeCompare(b.name));
    }, [filteredData]);

    const productSummary = useMemo(() => {
        const summary: { [key: string]: { name: string, sold: number, returned: number } } = {};

        Object.keys(productMap).forEach(productId => {
            summary[productId] = { name: productMap[productId], sold: 0, returned: 0 };
        });

        filteredData.forEach(d => {
            if (d.deliveryStatus === 'delivered') {
                Object.entries(d.deliveredItems as Record<string, number>).forEach(([id, qty]) => {
                    if (summary[id]) summary[id].sold += qty;
                });
            }
            Object.entries(d.emptyContainersReturned as Record<string, number>).forEach(([id, qty]) => {
                if (summary[id]) summary[id].returned += qty;
            });
        });
        

        return Object.values(summary);
    }, [filteredData]);

    return (
        <div className='space-y-6'>
            <div className='flex flex-col sm:flex-row justify-between sm:items-center gap-4'>
                <div>
                    <CardDescription>
                    Visualice el rendimiento y las tendencias de las operaciones de reparto.
                    </CardDescription>
                </div>
                <div className='flex items-center gap-2'>
                    <Select onValueChange={(value) => {
                        const now = new Date();
                        if (value === '7') setDateRange({ from: addDays(now, -7), to: now });
                        if (value === '30') setDateRange({ from: addDays(now, -30), to: now });
                        if (value === 'today') setDateRange({ from: now, to: now });
                    }}>
                        <SelectTrigger className='w-[180px]'>
                            <SelectValue placeholder="Seleccionar Periodo" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="today">Hoy</SelectItem>
                            <SelectItem value="7">Últimos 7 días</SelectItem>
                            <SelectItem value="30">Últimos 30 días</SelectItem>
                        </SelectContent>
                    </Select>
                    <Popover>
                        <PopoverTrigger asChild>
                        <Button
                            id="date"
                            variant={"outline"}
                            className={cn(
                            "w-[300px] justify-start text-left font-normal",
                            !dateRange && "text-muted-foreground"
                            )}
                        >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {dateRange?.from ? (
                            dateRange.to ? (
                                <>
                                {format(dateRange.from, "LLL dd, y")} -{" "}
                                {format(dateRange.to, "LLL dd, y")}
                                </>
                            ) : (
                                format(dateRange.from, "LLL dd, y")
                            )
                            ) : (
                            <span>Seleccione un rango</span>
                            )}
                        </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="end">
                        <Calendar
                            initialFocus
                            mode="range"
                            defaultMonth={dateRange?.from}
                            selected={dateRange}
                            onSelect={setDateRange}
                            numberOfMonths={2}
                        />
                        </PopoverContent>
                    </Popover>
                </div>
            </div>
            {filteredData.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-center text-muted-foreground">
                    <BarChart className="h-16 w-16 mb-4" />
                    <p className='text-lg font-semibold'>No hay datos disponibles</p>
                    <p>No se encontraron jornadas archivadas en el período de tiempo seleccionado.</p>
                </div>
            ) : (
                <>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total de Visitas</CardTitle>
                                <Truck className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{kpis.totalDeliveries}</div>
                                <p className="text-xs text-muted-foreground">Visitas registradas en el período</p>
                            </CardContent>
                        </Card>
                         <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Tasa de Éxito</CardTitle>
                                <CheckCircle className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{kpis.successRate.toFixed(1)}%</div>
                                <p className="text-xs text-muted-foreground">{kpis.successfulDeliveries} de {kpis.totalDeliveries} entregas exitosas</p>
                            </CardContent>
                        </Card>
                         <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Envases Recuperados</CardTitle>
                                <Package className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{kpis.totalEmpties}</div>
                                <p className="text-xs text-muted-foreground">Total de envases vacíos recogidos</p>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="grid gap-6 md:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle>Distribución de Estados de Entrega</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ResponsiveContainer width="100%" height={300}>
                                    <RechartsBarChart data={statusDistribution}>
                                        <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false}/>
                                        <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                                        <Tooltip cursor={{ fill: 'hsl(var(--muted))' }} />
                                        <Bar dataKey="value" name="Visitas" radius={[4, 4, 0, 0]} />
                                    </RechartsBarChart>
                                </ResponsiveContainer>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <CardTitle>Tendencia de Entregas</CardTitle>
                            </CardHeader>
                            <CardContent>
                                 <ResponsiveContainer width="100%" height={300}>
                                    <LineChart data={deliveryTrend}>
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="name" stroke="#888888" fontSize={12} />
                                        <YAxis stroke="#888888" fontSize={12} />
                                        <Tooltip />
                                        <Legend />
                                        <Line type="monotone" dataKey="Total" name="Total Visitas" stroke="hsl(var(--primary))" />
                                        <Line type="monotone" dataKey="Exitosas" name="Entregas Exitosas" stroke="hsl(var(--chart-2))" />
                                    </LineChart>
                                </ResponsiveContainer>
                            </CardContent>
                        </Card>
                    </div>
                     <Card>
                        <CardHeader>
                            <CardTitle>Resumen de Productos</CardTitle>
                            <CardDescription>Total de unidades vendidas y envases recuperados por producto en el período seleccionado.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Producto</TableHead>
                                        <TableHead className="text-right">Unidades Vendidas</TableHead>
                                        <TableHead className="text-right">Envases Vacíos Recuperados</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {productSummary.map((product) => (
                                        <TableRow key={product.name}>
                                            <TableCell className="font-medium">{product.name}</TableCell>
                                            <TableCell className="text-right font-bold">{product.sold}</TableCell>
                                            <TableCell className="text-right font-bold">{product.returned}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </>
            )}
        </div>
    )
}
