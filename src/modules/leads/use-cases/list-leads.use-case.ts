import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { Lead } from '../../../generated/prisma/client.js';
import type { ListLeadsQuery } from '../dto/list-leads.query.js';
import {
  LeadsRepository,
  type Paginated,
} from '../repositories/leads.repository.js';

@Injectable()
export class ListLeadsUseCase {
  constructor(private readonly leads: LeadsRepository) {}

  execute(authUser: AuthUser, query: ListLeadsQuery): Promise<Paginated<Lead>> {
    return this.leads.list(authUser.id, query);
  }
}
