import type { AuthUser } from '../../../../common/types/auth-user.js';
import { saveStepSchema } from '../../dto/save-step.dto.js';
import type { SearchProfilesRepository } from '../../repositories/search-profiles.repository.js';
import { SaveSearchProfileStepUseCase } from '../save-search-profile-step.use-case.js';

const user: AuthUser = {
  id: '11111111-1111-4111-8111-111111111111',
  firebaseUid: 'firebase-uid-1',
  email: 'a@b.co',
  emailVerified: true,
};

describe('SaveSearchProfileStepUseCase', () => {
  const profiles = { ensure: vi.fn(), saveStep: vi.fn() };
  const useCase = new SaveSearchProfileStepUseCase(
    profiles as unknown as SearchProfilesRepository,
  );

  beforeEach(() => vi.resetAllMocks());

  it('creates the profile first, then saves the step', async () => {
    const dto = saveStepSchema.parse({
      step: 6,
      data: { channels: ['email'] },
    });
    await useCase.execute(user, dto);

    expect(profiles.ensure).toHaveBeenCalledWith(user.id);
    expect(profiles.saveStep).toHaveBeenCalledWith(user.id, 6, {
      channels: ['email'],
    });
    expect(profiles.ensure.mock.invocationCallOrder[0]).toBeLessThan(
      profiles.saveStep.mock.invocationCallOrder[0],
    );
  });

  it('step 1: empty text → null, otherService only with "other"', () => {
    const dto = saveStepSchema.parse({
      step: 1,
      data: {
        website: '',
        services: ['web', 'seo'],
        otherService: 'drones',
        offer: '  Websites for dentists ',
        price: '2k_5k',
      },
    });

    expect(useCase.toPatch(dto)).toEqual({
      website: null,
      filledFromSite: false,
      services: ['web', 'seo'],
      otherService: null,
      offer: 'Websites for dentists',
      price: '2k_5k',
    });
  });

  it('step 2: drops empty past-client inputs', () => {
    const dto = saveStepSchema.parse({
      step: 2,
      data: { industries: ['Dentists'], pastClients: ['Smile Co', '', ''] },
    });

    expect(useCase.toPatch(dto)).toEqual({
      industries: ['Dentists'],
      pastClients: ['Smile Co'],
      avoid: [],
    });
  });

  it('step 3: languageOther only when "Other" is selected', () => {
    const dto = saveStepSchema.parse({
      step: 3,
      data: {
        areas: [{ city: 'Toronto', region: 'ON', radiusKm: 25 }],
        languages: ['English'],
        languageOther: 'Ukrainian',
      },
    });

    expect(useCase.toPatch(dto)).toEqual({
      areas: [{ city: 'Toronto', region: 'ON', radiusKm: 25 }],
      languages: ['English'],
      languageOther: null,
    });
  });

  it('step 5: saves popularity levels and the chains switch', () => {
    const dto = saveStepSchema.parse({
      step: 5,
      data: { popularity: ['low', 'medium'], noChains: true },
    });

    expect(useCase.toPatch(dto)).toEqual({
      popularity: ['low', 'medium'],
      noChains: true,
    });
  });
});

describe('saveStepSchema', () => {
  const fails = (input: unknown) => !saveStepSchema.safeParse(input).success;

  it('requires at least one service on step 1', () => {
    expect(fails({ step: 1, data: { services: [] } })).toBe(true);
  });

  it('requires at least one concrete area on step 3', () => {
    expect(
      fails({ step: 3, data: { areas: [], languages: ['English'] } }),
    ).toBe(true);
  });

  it('no longer accepts "anywhere" on step 3', () => {
    const area = { city: 'Toronto', region: 'ON', radiusKm: 25 };
    expect(
      fails({
        step: 3,
        data: { anywhere: true, areas: [area], languages: ['English'] },
      }),
    ).toBe(true);
    expect(
      fails({ step: 3, data: { areas: [area], languages: ['English'] } }),
    ).toBe(false);
  });

  it('step 5: requires a known popularity level and rejects old sizes', () => {
    expect(fails({ step: 5, data: { popularity: [], noChains: true } })).toBe(
      true,
    );
    expect(
      fails({ step: 5, data: { popularity: ['huge'], noChains: true } }),
    ).toBe(true);
    expect(fails({ step: 5, data: { sizes: ['small'], noChains: true } })).toBe(
      true,
    );
    expect(
      fails({ step: 5, data: { popularity: ['high'], noChains: false } }),
    ).toBe(false);
  });

  it('rejects unknown steps, unknown fields and unknown signal ids', () => {
    expect(fails({ step: 8, data: {} })).toBe(true);
    expect(fails({ step: 6, data: { channels: ['email'], extra: 1 } })).toBe(
      true,
    );
    expect(fails({ step: 4, data: { signals: { telepathy: 'must' } } })).toBe(
      true,
    );
    expect(
      fails({ step: 4, data: { signals: { site: 'must', ads: 'nice' } } }),
    ).toBe(false);
  });

  it('rejects an unknown price range', () => {
    expect(fails({ step: 1, data: { services: ['web'], price: '1m' } })).toBe(
      true,
    );
  });
});
