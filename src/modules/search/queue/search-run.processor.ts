import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { SearchPipelineService } from '../pipeline/search-pipeline.service.js';
import { SEARCH_RUNS_QUEUE, type SearchRunJob } from './search-runs.queue.js';

/** Runs queued searches, two at a time per worker process. */
@Processor(SEARCH_RUNS_QUEUE, { concurrency: 2 })
export class SearchRunProcessor extends WorkerHost {
  private readonly logger = new Logger(SearchRunProcessor.name);

  constructor(private readonly pipeline: SearchPipelineService) {
    super();
  }

  async process(job: Job<SearchRunJob>): Promise<void> {
    this.logger.log(`Search run ${job.data.runId} started`);
    // the pipeline records failures on the run itself; a thrown error here is unexpected
    await this.pipeline.execute(job.data.runId);
  }
}
