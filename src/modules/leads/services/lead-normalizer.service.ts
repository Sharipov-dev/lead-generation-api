import { Injectable } from '@nestjs/common';

/**
 * Нормализация контактных данных лида. Общая для create/update,
 * чтобы дедупликация по (owner_id, email) работала предсказуемо.
 */
@Injectable()
export class LeadNormalizerService {
  email<T extends string | null | undefined>(value: T): T {
    return (
      typeof value === 'string' ? value.trim().toLowerCase() : value
    ) as T;
  }

  /** Оставляет цифры и ведущий «+»: "+7 (999) 123-45-67" → "+79991234567". */
  phone<T extends string | null | undefined>(value: T): T {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    const digits = trimmed.replace(/\D/g, '');
    return (trimmed.startsWith('+') ? `+${digits}` : digits) as T;
  }
}
