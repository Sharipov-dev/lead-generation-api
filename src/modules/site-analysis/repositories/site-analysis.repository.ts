import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { Prisma, SiteAnalysis } from '../../../generated/prisma/client.js';

export type SiteAnalysisData = Prisma.SiteAnalysisCreateInput;

@Injectable()
export class SiteAnalysisRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByDomains(domains: string[]): Promise<SiteAnalysis[]> {
    if (domains.length === 0) return Promise.resolve([]);
    return this.prisma.siteAnalysis.findMany({
      where: { domain: { in: domains } },
    });
  }

  /** Inserts or replaces the whole analysis of a domain. */
  upsert(data: SiteAnalysisData): Promise<SiteAnalysis> {
    const { domain, ...rest } = data;
    return this.prisma.siteAnalysis.upsert({
      where: { domain },
      create: data,
      update: rest,
    });
  }
}
