import { Module } from '@nestjs/common';
import { SiteAnalysisRepository } from './repositories/site-analysis.repository.js';
import { FetchHttpGetter, HTTP_GETTER } from './services/http-getter.js';
import { SiteAnalysisService } from './services/site-analysis.service.js';
import { SiteFetcher } from './services/site-fetcher.service.js';

/** Website download and signal extraction, cached per domain (`site_analyses`). */
@Module({
  providers: [
    SiteAnalysisRepository,
    SiteFetcher,
    SiteAnalysisService,
    { provide: HTTP_GETTER, useClass: FetchHttpGetter },
  ],
  exports: [SiteAnalysisService],
})
export class SiteAnalysisModule {}
