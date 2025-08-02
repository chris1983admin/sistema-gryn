
'use client';

import { useState } from 'react';
import { Bot, Loader2, Sparkles, AlertTriangle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { analyzeDiscrepancy, type DiscrepancyAnalysisInput } from '@/ai/flows/discrepancy-analysis';
import { ScrollArea } from '../ui/scroll-area';
import { Card, CardContent } from '../ui/card';
import { useAuth } from '@/contexts/auth-context';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';

/**
* Componente que proporciona una interfaz para el análisis de discrepancias de stock basado en IA.
* Utiliza automáticamente los datos del último turno completado para generar un análisis.
*/

export function DiscrepancyAnalyzer() {
  const [analysisResult, setAnalysisResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { lastShipment, routeSheet, pendingReturn } = useAuth();
  
  const canAnalyze = !!(lastShipment && routeSheet.length > 0 && pendingReturn);

  /**
* Gestiona la solicitud de análisis. Construye la entrada para el flujo de IA
* a partir del estado de la aplicación y muestra el resultado.
*/

  async function handleAnalysis() {
    if (!canAnalyze) {
        setError('No hay datos suficientes para realizar un análisis. Asegúrese de que haya una jornada finalizada y una conciliación pendiente.');
        return;
    }

    setIsLoading(true);
    setAnalysisResult('');
    setError(null);

    const input: DiscrepancyAnalysisInput = {
      initialShipment: lastShipment,
      routeSheet: routeSheet,
      finalConciliation: pendingReturn
    };

    try {
      const result = await analyzeDiscrepancy(input);
      setAnalysisResult(result.analysis);
    } catch (e) {
      console.error(e);
      const errorMessage = e instanceof Error ? e.message : 'Ocurrió un error desconocido.';
      setError(`Ocurrió un error al realizar el análisis: ${errorMessage}`);
      setAnalysisResult('');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div>
      <Button onClick={handleAnalysis} disabled={isLoading || !canAnalyze} className="w-full mt-4">
        {isLoading ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="mr-2 h-4 w-4" />
        )}
        Generar Análisis de Última Jornada
      </Button>

      {error && (
        <Alert variant="destructive" className="mt-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Error de Análisis</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {(isLoading || analysisResult) && (
        <div className="mt-4">
          <h3 className="text-lg font-semibold mb-2">Resultado del Análisis</h3>
          <Card>
            <CardContent className="p-4">
              {isLoading && <p className="flex items-center"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Analizando datos de la jornada...</p>}
              {analysisResult && (
                <ScrollArea className="h-[300px] w-full">
                    <p className="text-sm whitespace-pre-wrap font-mono">{analysisResult}</p>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
