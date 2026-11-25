import { Injectable } from '@nestjs/common';

/**
 * Normalizes lead contact data. Shared by create/update so that
 * deduplication on (owner_id, email) behaves predictably.
 */
@Injectable()
export class LeadNormalizerService {
  email<T extends string | null | undefined>(value: T): T {
    return (
      typeof value === 'string' ? value.trim().toLowerCase() : value
    ) as T;
  }

  /** Keeps digits and a leading "+": "+7 (999) 123-45-67" → "+79991234567". */
  phone<T extends string | null | undefined>(value: T): T {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    const digits = trimmed.replace(/\D/g, '');
    return (trimmed.startsWith('+') ? `+${digits}` : digits) as T;
  }
}
