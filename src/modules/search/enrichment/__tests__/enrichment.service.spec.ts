import { PlacesBudget } from '../../../places/api/places-budget.js';
import type { PlacesClient } from '../../../places/api/places.client.js';
import type { PlaceData } from '../../../places/api/places.types.js';
import type { PlacesRepository } from '../../../places/repositories/places.repository.js';
import type { CellPlacesQueries } from '../../repositories/cell-places.queries.js';
import { EnrichmentService, planEnrichment } from '../enrichment.service.js';

const cell = (placeId: string, quadkey: string, placeCount: number) => ({
  placeId,
  queryKey: 'type:dentist',
  quadkey,
  placeCount,
});
const place = (id: string): PlaceData => ({
  id,
  name: id,
  address: null,
  lat: null,
  lng: null,
  types: [],
  primaryType: null,
  businessStatus: 'OPERATIONAL',
  phone: null,
  website: null,
  rating: null,
  userRatingCount: null,
  mapsUri: null,
});

describe('planEnrichment', () => {
  it('buys one new place with Details and many with a cell refetch', () => {
    const steps = planEnrichment(
      ['a', 'b', 'c', 'd'],
      [
        cell('a', '0313', 15),
        cell('b', '0313', 15),
        cell('c', '0313', 15),
        cell('d', '0320', 40),
      ],
    );
    expect(steps).toEqual([
      expect.objectContaining({
        kind: 'cell',
        quadkey: '0313',
        placeIds: ['a', 'b', 'c'],
        costUsd: 0.035,
      }),
      expect.objectContaining({ kind: 'details', placeId: 'd' }),
    ]);
  });

  it('prefers Details when a refetch would cost more', () => {
    // 2 new places in a 60-place cell: 3 pages ($0.105) vs 2 details ($0.04)
    const steps = planEnrichment(
      ['a', 'b'],
      [cell('a', '0313', 60), cell('b', '0313', 60)],
    );
    expect(steps.map((s) => s.kind)).toEqual(['details', 'details']);
  });

  it('assigns a place to its smallest cell', () => {
    const steps = planEnrichment(
      ['a', 'b'],
      [cell('a', '03', 60), cell('a', '0313', 10), cell('b', '0313', 10)],
    );
    expect(steps[0]).toMatchObject({ kind: 'cell', quadkey: '0313' });
  });
});

describe('EnrichmentService', () => {
  function setup(known: Set<string>) {
    const repo = {
      unknownIds: vi.fn(async (ids: string[]) =>
        ids.filter((i) => !known.has(i)),
      ),
      saveEnterprise: vi.fn(async (ps: PlaceData[]) =>
        ps.forEach((p) => known.add(p.id)),
      ),
    };
    const client = {
      details: vi.fn(async (id: string, budget: PlacesBudget) => {
        budget.assertCanSpend(0.02);
        budget.charge(0.02);
        return place(id);
      }),
      searchEnterprise: vi.fn(
        async (_q: unknown, _r: unknown, budget: PlacesBudget) => {
          budget.assertCanSpend(0.035);
          budget.charge(0.035);
          return { places: ['a', 'b', 'c', 'x'].map(place) };
        },
      ),
    };
    const cells = { cellsOf: vi.fn() };
    const service = new EnrichmentService(
      client as unknown as PlacesClient,
      repo as unknown as PlacesRepository,
      cells as unknown as CellPlacesQueries,
    );
    return { service, client, repo };
  }

  it('skips places that became known and stops when paid calls are off', async () => {
    const known = new Set(['d']);
    const { service, client } = setup(known);
    const steps = planEnrichment(
      ['a', 'b', 'c', 'd'],
      [
        cell('a', '0313', 15),
        cell('b', '0313', 15),
        cell('c', '0313', 15),
        cell('d', '0320', 40),
      ],
    );

    const off = await service.runBatch(
      [...steps],
      new PlacesBudget(false, 5),
      10,
    );
    expect(off).toEqual({
      enriched: 0,
      spentUsd: 0,
      stoppedBy: 'paid_disabled',
    });

    const on = await service.runBatch(steps, new PlacesBudget(true, 5), 10);
    expect(on.enriched).toBe(3);
    expect(on.spentUsd).toBeCloseTo(0.035);
    expect(client.details).not.toHaveBeenCalled(); // 'd' was already known
  });

  it('stops at the run budget', async () => {
    const { service } = setup(new Set());
    const steps = planEnrichment(
      ['p1', 'p2', 'p3'],
      [cell('p1', '1', 60), cell('p2', '2', 60), cell('p3', '3', 60)],
    );
    const result = await service.runBatch(
      steps,
      new PlacesBudget(true, 0.05),
      10,
    );
    expect(result).toMatchObject({ enriched: 2, stoppedBy: 'budget' });
    expect(steps).toHaveLength(1);
  });
});
