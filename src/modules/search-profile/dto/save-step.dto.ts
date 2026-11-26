import { z } from 'zod';
import {
  businessSizeSchema,
  languageSchema,
  outreachChannelSchema,
  priceRangeSchema,
  searchAreaSchema,
  serviceTypeSchema,
  signalMapSchema,
} from './search-profile.enums.js';

// Each step sends all fields of its screen. Optional text fields that are
// missing or empty are stored as null (the use case normalizes them).

const step1Schema = z.strictObject({
  website: z.string().trim().max(200).optional(),
  filledFromSite: z.boolean().default(false),
  services: z.array(serviceTypeSchema).min(1, 'Pick at least one service'),
  otherService: z.string().trim().max(200).optional(),
  offer: z.string().trim().max(1000).optional(),
  price: priceRangeSchema.optional(),
});

const step2Schema = z.strictObject({
  industries: z
    .array(z.string().trim().min(1).max(100))
    .min(1, 'Pick at least one kind of client')
    .max(50),
  pastClients: z.array(z.string().trim().max(200)).max(3).default([]),
  avoid: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
});

const step3Schema = z
  .strictObject({
    anywhere: z.boolean(),
    areas: z.array(searchAreaSchema).max(50),
    languages: z.array(languageSchema).min(1, 'Pick a language'),
    languageOther: z.string().trim().max(100).optional(),
  })
  .refine((v) => v.anywhere || v.areas.length > 0, {
    message: 'Add an area or search anywhere',
    path: ['areas'],
  });

const step4Schema = z.strictObject({ signals: signalMapSchema });

const step5Schema = z.strictObject({
  sizes: z.array(businessSizeSchema).min(1, 'Pick at least one size'),
  noChains: z.boolean(),
});

const step6Schema = z.strictObject({
  channels: z.array(outreachChannelSchema).min(1, 'Pick at least one channel'),
});

const step7Schema = z.strictObject({
  skipListFile: z.string().trim().max(500).optional(),
});

export const saveStepSchema = z
  .discriminatedUnion('step', [
    z.strictObject({ step: z.literal(1), data: step1Schema }),
    z.strictObject({ step: z.literal(2), data: step2Schema }),
    z.strictObject({ step: z.literal(3), data: step3Schema }),
    z.strictObject({ step: z.literal(4), data: step4Schema }),
    z.strictObject({ step: z.literal(5), data: step5Schema }),
    z.strictObject({ step: z.literal(6), data: step6Schema }),
    z.strictObject({ step: z.literal(7), data: step7Schema }),
  ])
  .meta({ id: 'SaveSearchProfileStep' });

export type SaveStepDto = z.infer<typeof saveStepSchema>;
export type StepData = SaveStepDto['data'];
