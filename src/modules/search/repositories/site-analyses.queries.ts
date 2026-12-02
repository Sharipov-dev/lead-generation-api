import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service.js';
import type { SiteAnalysis } from '../../../generated/prisma/client.js';

/** Read-only access to cached site analyses for the results page. */
@Injectable()
export class SiteAnalysesQueries {
  constructor(private readonly prisma: PrismaService) {}

  findByDomains(domains: readonly string[]): Promise<SiteAnalysis[]> {
    if (domains.length === 0) return Promise.resolve([]);
    return this.prisma.siteAnalysis.findMany({ where: { domain: { in: [...domains] } } });
  }
}
