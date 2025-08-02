
'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { History, ListOrdered } from 'lucide-react';
import { type HistoryEntry } from '@/contexts/auth-context';
import { ScrollArea } from '../ui/scroll-area';
import { Badge } from '../ui/badge';
import { useAuth } from '@/contexts/auth-context';

interface HistoryLogProps {
  history: HistoryEntry[];
  title: string;
}

const roleColors: { [key: string]: 'default' | 'secondary' | 'destructive' } = {
    'Administración': 'default',
    'Despacho': 'secondary',
    'Reparto': 'destructive',
};


export function HistoryLog({ history: fullHistory, title }: HistoryLogProps) {
    const { userRole } = useAuth();

    const roleMap: {[key: string]: string} = {
        'admin': 'Administración',
        'despacho': 'Despacho',
        'reparto': 'Reparto',
    };

    const currentRoleName = userRole ? roleMap[userRole] : '';

    const history = currentRoleName === 'Administración' 
        ? fullHistory 
        : fullHistory.filter(entry => entry.role === currentRoleName);

  return (
    <>
        {title && (
            <CardHeader>
                <CardTitle className='flex items-center gap-2'>
                    <ListOrdered className="h-5 w-5"/>
                    {title}
                </CardTitle>
                <CardDescription>Registro de los últimos movimientos realizados.</CardDescription>
            </CardHeader>
        )}
        <ScrollArea className="h-[400px]">
            {history.length > 0 ? (
                <ul className="space-y-4 pr-4">
                    {history.map((entry, index) => (
                        <li key={`${entry.id}-${index}`} className="flex flex-col p-3 rounded-md border bg-muted/50">
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-sm font-semibold">{entry.action}</span>
                                <Badge variant={roleColors[entry.role] || 'default'}>{entry.role}</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mb-2">
                                {new Date(entry.timestamp).toLocaleString('es-AR', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                })}
                            </p>
                            <p className="text-sm">{entry.details}</p>
                        </li>
                    ))}
                </ul>
            ) : (
                <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground p-8">
                    <History className="h-12 w-12 mb-4" />
                    <p>No hay movimientos en el historial.</p>
                </div>
            )}
        </ScrollArea>
    </>
  );
}
