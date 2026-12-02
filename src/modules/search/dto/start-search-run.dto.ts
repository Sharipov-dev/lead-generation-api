import { z } from 'zod';

export const MAX_PLACES_PER_RUN = 100;

export const startSearchRunSchema = z
  .object({
    /** businesses to find; defaults to 20 or what is left of the monthly quota */
    count: z.number().int().min(1).max(MAX_PLACES_PER_RUN).optional(),
  })
  .meta({ id: 'StartSearchRun' });

export type StartSearchRunDto = z.infer<typeof startSearchRunSchema>;
