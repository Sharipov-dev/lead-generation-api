import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { PlacesModule } from '../places/places.module.js';
import { ScoringModule } from '../scoring/scoring.module.js';
import { SiteAnalysisModule } from '../site-analysis/site-analysis.module.js';
import { SearchRunsController } from './controllers/search-runs.controller.js';
import { CoverageService } from './coverage/coverage.service.js';
import { EnrichmentService } from './enrichment/enrichment.service.js';
import { SearchPipelineService } from './pipeline/search-pipeline.service.js';
import { SearchRunProcessor } from './queue/search-run.processor.js';
import { SEARCH_RUNS_QUEUE } from './queue/search-runs.queue.js';
import { CellPlacesQueries } from './repositories/cell-places.queries.js';
import { DeliveryQueries } from './repositories/delivery.queries.js';
import { SearchCellsQueries } from './repositories/search-cells.queries.js';
import { SearchInputsRepository } from './repositories/search-inputs.repository.js';
import { SearchRunsRepository } from './repositories/search-runs.repository.js';
import { SiteAnalysesQueries } from './repositories/site-analyses.queries.js';
import { LeadScorer } from './scoring/lead-scorer.js';
import { RemoteLeadScorer } from './scoring/remote-lead-scorer.js';
import { GetQuotaUseCase } from './use-cases/get-quota.use-case.js';
import { GetSearchRunUseCase } from './use-cases/get-search-run.use-case.js';
import { ListRunPlacesUseCase } from './use-cases/list-run-places.use-case.js';
import { ListSearchRunsUseCase } from './use-cases/list-search-runs.use-case.js';
import { StartSearchRunUseCase } from './use-cases/start-search-run.use-case.js';

/** Stage 2: coverage of Google Places, buying data, filters, delivery. */
@Module({
  imports: [
    PlacesModule,
    SiteAnalysisModule,
    ScoringModule,
    BullModule.registerQueue({ name: SEARCH_RUNS_QUEUE }),
  ],
  controllers: [SearchRunsController],
  providers: [
    SearchCellsQueries,
    CellPlacesQueries,
    SearchRunsRepository,
    SearchInputsRepository,
    DeliveryQueries,
    SiteAnalysesQueries,
    CoverageService,
    EnrichmentService,
    SearchPipelineService,
    SearchRunProcessor,
    { provide: LeadScorer, useClass: RemoteLeadScorer },
    StartSearchRunUseCase,
    GetSearchRunUseCase,
    ListSearchRunsUseCase,
    ListRunPlacesUseCase,
    GetQuotaUseCase,
  ],
})
export class SearchModule {}
