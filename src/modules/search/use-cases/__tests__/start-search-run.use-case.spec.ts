import {
  BadRequestException,
  ConflictException,
  HttpException,
} from '@nestjs/common';
import { StartSearchRunUseCase } from '../start-search-run.use-case.js';

const user = { id: 'u1' } as never;

function setup(
  opts: { completed?: boolean; active?: boolean; remaining?: number } = {},
) {
  const runs = {
    findActive: vi.fn(async () => (opts.active ? { id: 'old' } : null)),
    create: vi.fn(async (ownerId: string, requested: number) => ({
      id: 'r1',
      ownerId,
      requested,
    })),
  };
  const inputs = {
    load: vi.fn(async () => ({
      profile: { completedAt: opts.completed === false ? null : new Date() },
    })),
  };
  const delivery = {
    quota: vi.fn(async () => ({ remaining: opts.remaining ?? 100 })),
  };
  const queue = { add: vi.fn() };
  const useCase = new StartSearchRunUseCase(
    runs as never,
    inputs as never,
    delivery as never,
    queue as never,
  );
  return { useCase, runs, queue };
}

describe('StartSearchRunUseCase', () => {
  it('creates a run and queues it under the run id', async () => {
    const { useCase, runs, queue } = setup();
    await useCase.execute(user, { count: 30 });
    expect(runs.create).toHaveBeenCalledWith('u1', 30);
    expect(queue.add).toHaveBeenCalledWith(
      'run',
      { runId: 'r1' },
      expect.objectContaining({ jobId: 'r1' }),
    );
  });

  it('defaults to 20 and caps the count at the quota left', async () => {
    const a = setup();
    await a.useCase.execute(user, {});
    expect(a.runs.create).toHaveBeenCalledWith('u1', 20);
    const b = setup({ remaining: 7 });
    await b.useCase.execute(user, { count: 50 });
    expect(b.runs.create).toHaveBeenCalledWith('u1', 7);
  });

  it('rejects an unfinished onboarding, a running search and a used-up quota', async () => {
    await expect(
      setup({ completed: false }).useCase.execute(user, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      setup({ active: true }).useCase.execute(user, {}),
    ).rejects.toBeInstanceOf(ConflictException);
    const err = await setup({ remaining: 0 })
      .useCase.execute(user, {})
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(402);
  });
});
