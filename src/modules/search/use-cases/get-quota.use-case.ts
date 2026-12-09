import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import {
  DeliveryQueries,
  type QuotaState,
} from '../repositories/delivery.queries.js';

@Injectable()
export class GetQuotaUseCase {
  constructor(private readonly delivery: DeliveryQueries) {}

  execute(user: AuthUser): Promise<QuotaState> {
    return this.delivery.quota(user.id);
  }
}
