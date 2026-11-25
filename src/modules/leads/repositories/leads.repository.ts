import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { Lead, Prisma } from '../../../generated/prisma/client.js';
import type { ListLeadsQuery } from '../dto/list-leads.query.js';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

@Injectable()
export class LeadsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: Prisma.LeadUncheckedCreateInput): Promise<Lead> {
    return this.prisma.lead.create({ data });
  }

  findOwned(id: string, ownerId: string): Promise<Lead | null> {
    return this.prisma.lead.findFirst({ where: { id, ownerId } });
  }

  async list(ownerId: string, query: ListLeadsQuery): Promise<Paginated<Lead>> {
    const where: Prisma.LeadWhereInput = {
      ownerId,
      status: query.status,
      ...(query.search && {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
          { company: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.lead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.lead.count({ where }),
    ]);

    return { items, total, page: query.page, limit: query.limit };
  }

  update(id: string, data: Prisma.LeadUpdateInput): Promise<Lead> {
    return this.prisma.lead.update({ where: { id }, data });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.lead.delete({ where: { id } });
  }
}
