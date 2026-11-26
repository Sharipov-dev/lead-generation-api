import { z } from 'zod';
import { exclusionSourceSchema } from './search-profile.enums.js';

export const exclusionItemSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(200).optional(),
    domain: z.string().trim().min(1).max(200).optional(),
    mapsUrl: z.url().max(1000).optional(),
  })
  .refine((v) => v.name || v.domain || v.mapsUrl, {
    message: 'Provide a name, domain or Maps link',
  });

export const addExclusionsSchema = z
  .strictObject({
    source: exclusionSourceSchema,
    items: z.array(exclusionItemSchema).min(1).max(1000),
  })
  .meta({ id: 'AddExclusions' });

export const importSkipListSchema = z
  .strictObject({
    source: exclusionSourceSchema,
    /** one business per line: a name, a website or a Google Maps link (CSV: first column) */
    text: z.string().min(1).max(200_000),
  })
  .meta({ id: 'ImportSkipList' });

export type ExclusionItem = z.infer<typeof exclusionItemSchema>;
export type AddExclusionsDto = z.infer<typeof addExclusionsSchema>;
export type ImportSkipListDto = z.infer<typeof importSkipListSchema>;
