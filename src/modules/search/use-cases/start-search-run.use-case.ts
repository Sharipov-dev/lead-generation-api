import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Queue } from 'bullmq';
import type { AuthUser } from '../../../common/types/auth-user.js';
import type { SearchRun } from '../../../generated/prisma/client.js';
import type { StartSearchRunDto } from '../dto/start-search-run.dto.js';
import { DeliveryQueries } from '../repositories/delivery.queries.js';
import { SearchInputsRepository } from '../repositories/search-inputs.repository.js';
import { SearchRunsRepository } from '../repositories/search-runs.repository.js';
import {
  SEARCH_RUNS_QUEUE,
  type SearchRunJob,
} from '../queue/search-runs.queue.js';

const DEFAULT_RUN_SIZE = 20;

@Injectable()
export class StartSearchRunUseCase {
  constructor(
    private readonly runs: SearchRunsRepository,
    private readonly inputs: SearchInputsRepository,
    private readonly delivery: DeliveryQueries,
    @InjectQueue(SEARCH_RUNS_QUEUE) private readonly queue: Queue<SearchRunJob>,
  ) {}

  async execute(user: AuthUser, dto: StartSearchRunDto): Promise<SearchRun> {
    const inputs = await this.inputs.load(user.id);
    if (!inputs?.profile.completedAt)
      throw new BadRequestException('Finish onboarding before searching');
    if (await this.runs.findActive(user.id))
      throw new ConflictException('A search is already running');

    const quota = await this.delivery.quota(user.id);
    if (quota.remaining === 0) {
      throw new HttpException(
        'Your monthly quota of places is used up',
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
    const requested = Math.min(dto.count ?? DEFAULT_RUN_SIZE, quota.remaining);

    const run = await this.runs.create(user.id, requested);
    await this.queue.add(
      'run',
      { runId: run.id },
      { jobId: run.id, removeOnComplete: 1000, removeOnFail: 1000 },
    );
    return run;
  }
}
