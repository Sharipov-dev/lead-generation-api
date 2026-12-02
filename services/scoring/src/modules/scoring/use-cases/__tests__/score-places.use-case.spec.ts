import { BadGatewayException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { placeInput, request } from '../../__tests__/fixtures.js';
import { FakeScoringModel } from '../../models/fake-scoring.model.js';
import {
  ScoringModelError,
  type ScoringBatch,
  type ScoringModel,
} from '../../models/scoring-model.js';
import { ScorePlacesUseCase } from '../score-places.use-case.js';

const config = (batchSize: number) =>
  ({ get: vi.fn(() => batchSize) }) as unknown as ConfigService<any, true>;

const places = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    placeInput({ placeId: `place-${i}`, name: `Place ${i}` }),
  );

describe('ScorePlacesUseCase', () => {
  it('splits places into batches, keeps request order and sums usage', async () => {
    const fake = new FakeScoringModel();
    const calls: ScoringBatch[] = [];
    const model: ScoringModel = {
      name: 'spy',
      scoreBatch: (batch) => {
        calls.push(batch);
        return fake.scoreBatch(batch);
      },
    };
    const useCase = new ScorePlacesUseCase(model, config(10));

    const res = await useCase.execute(request(places(23)));

    expect(calls.map((b) => b.places.length)).toEqual([10, 10, 3]);
    // refs restart per batch
    expect(calls[1].places[0].ref).toBe('p1');
    expect(res.model).toBe('spy');
    expect(res.scores.map((s) => s.placeId)).toEqual(
      places(23).map((p) => p.placeId),
    );
    expect(res.usage.inputTokens).toBeGreaterThan(0);
  });

  it('answers 502 when a model call fails', async () => {
    const model: ScoringModel = {
      name: 'down',
      scoreBatch: () => Promise.reject(new ScoringModelError('HTTP 503')),
    };
    const useCase = new ScorePlacesUseCase(model, config(10));

    await expect(useCase.execute(request())).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });

  it('is deterministic with the fake model', async () => {
    const useCase = new ScorePlacesUseCase(new FakeScoringModel(), config(10));
    const a = await useCase.execute(request(places(3)));
    const b = await useCase.execute(request(places(3)));
    expect(a).toEqual(b);
    expect(a.scores[0]).toMatchObject({
      verdict: 'fit',
      signals: { booking: 'yes', site: 'no' },
    });
  });
});
