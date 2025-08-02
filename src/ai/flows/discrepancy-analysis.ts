'use server';

/**
 * @fileOverview An AI-powered tool that analyzes inventory discrepancies across all sectors and suggests possible causes.
 *
 * - analyzeDiscrepancy - A function that handles the discrepancy analysis process.
 * - DiscrepancyAnalysisInput - The input type for the analyzeDiscrepancy function.
 * - DiscrepancyAnalysisOutput - The return type for the analyzeDiscrepancy function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const DeliveryRecordSchema = z.record(z.string(), z.number());

const RouteSheetEntrySchema = z.object({
  clientId: z.number(),
  client: z.string(),
  address: z.string(),
  zona: z.string(),
  barrio: z.string(),
  telefono: z.string(),
  clientStatus: z.enum(['Activo', 'Inactivo']),
  deliveryStatus: z.enum(['pending', 'delivered', 'not_home', 'declined', 'failed']),
  deliveryNotes: z.string().optional(),
  deliveredItems: DeliveryRecordSchema,
  emptyContainersReturned: DeliveryRecordSchema,
  envasesEnPosesion: DeliveryRecordSchema,
});

const PendingReturnSchema = z.object({
    llenos: DeliveryRecordSchema.describe('Full containers returned by the delivery person.'),
    vacios: DeliveryRecordSchema.describe('Empty containers returned by the delivery person.'),
});

const DiscrepancyAnalysisInputSchema = z.object({
  initialShipment: DeliveryRecordSchema.describe('The initial inventory sent from Despacho to Reparto.'),
  routeSheet: z.array(RouteSheetEntrySchema).describe('The full route sheet with the details of each delivery.'),
  finalConciliation: PendingReturnSchema.describe('The final conciliation submitted by the delivery person at the end of the day.'),
}).describe('Input data for discrepancy analysis, including the initial shipment, the detailed route sheet, and the final conciliation from the delivery person.');

export type DiscrepancyAnalysisInput = z.infer<typeof DiscrepancyAnalysisInputSchema>;

const DiscrepancyAnalysisOutputSchema = z.object({
  analysis: z.string().describe('A detailed analysis of inventory discrepancies. It should compare the expected final stock with the actual declared stock, explain any differences by citing specific client deliveries or returns, and highlight any unexplained losses, demanding clarification.'),
}).describe('Output of the discrepancy analysis, providing insights into potential issues.');
export type DiscrepancyAnalysisOutput = z.infer<typeof DiscrepancyAnalysisOutputSchema>;

export async function analyzeDiscrepancy(input: DiscrepancyAnalysisInput): Promise<DiscrepancyAnalysisOutput> {
  return analyzeDiscrepancyFlow(input);
}

const prompt = ai.definePrompt({
  name: 'discrepancyAnalysisPrompt',
  input: {schema: DiscrepancyAnalysisInputSchema},
  output: {schema: DiscrepancyAnalysisOutputSchema},
  prompt: `You are an expert inventory auditor for a water delivery company called "Agua Gryn". Your task is to analyze the provided data from a delivery driver's shift to find any discrepancies.

You must be precise and methodical. Follow these steps:
1. Calculate the total items sold for each product based on the 'routeSheet' (only for 'delivered' status).
2. Calculate the total empty containers that should have been returned by the driver based on the 'routeSheet'.
3. Based on the 'initialShipment' and the items sold, calculate the expected number of full containers the driver should have leftover.
4. Compare your calculated "expected leftover full containers" with what the driver declared in 'finalConciliation.llenos'.
5. Compare your calculated "total empty containers" with what the driver declared in 'finalConciliation.vacios'.
6. Generate a detailed analysis.
   - If everything matches, state that the conciliation is correct and there are no discrepancies.
   - If there are discrepancies, explain them clearly.
   - For discrepancies in EMPTY containers, check the 'emptyContainersReturned' for each client in the 'routeSheet'. The sum of these should match the 'finalConciliation.vacios'. If it doesn't, point out the error.
   - For discrepancies in FULL containers (sobrante), if the actual number is lower than expected, this is a "pérdida no justificada" (unjustified loss). Highlight this in bold, state the exact missing quantity for each product, and demand an explanation for the loss.
   - Be firm and professional in your analysis.

Here is the data for the shift:

**1. Initial Shipment from Despacho to Reparto:**
{{#each initialShipment}}
- {{ @key }}: {{ this }}
{{/each}}

**2. Route Sheet (Delivery Records):**
{{#each routeSheet}}
- Client: {{ this.client }} (Status: {{ this.deliveryStatus }})
  - Delivered: {{#each this.deliveredItems}}{{ @key }}: {{ this }}{{else}}None{{/each}}
  - Empties Returned: {{#each this.emptyContainersReturned}}{{ @key }}: {{ this }}{{else}}None{{/each}}
{{/each}}

**3. Final Conciliation by Driver:**
- Full Leftover (Sobrante Lleno):
{{#each finalConciliation.llenos}}
  - {{ @key }}: {{ this }}
{{/each}}
- Empties Returned (Total Vacíos):
{{#each finalConciliation.vacios}}
  - {{ @key }}: {{ this }}
{{/each}}

**Auditor's Analysis:**
`,
});


const analyzeDiscrepancyFlow = ai.defineFlow(
  {
    name: 'analyzeDiscrepancyFlow',
    inputSchema: DiscrepancyAnalysisInputSchema,
    outputSchema: DiscrepancyAnalysisOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
