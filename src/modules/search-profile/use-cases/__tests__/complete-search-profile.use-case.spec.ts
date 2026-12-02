import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../../../common/types/auth-user.js';
import type { SearchProfilesRepository } from '../../repositories/search-profiles.repository.js';
import { CompleteSearchProfileUseCase } from '../complete-search-profile.use-case.js';

const user = { id: 'u1' } as AuthUser;

describe('CompleteSearchProfileUseCase', () => {
  const profiles = { findByUserId: vi.fn(), markCompleted: vi.fn() };
  const useCase = new CompleteSearchProfileUseCase(
    profiles as unknown as SearchProfilesRepository,
  );

  beforeEach(() => vi.resetAllMocks());

  it('404 when onboarding has not started', async () => {
    profiles.findByUserId.mockResolvedValue(null);
    await expect(useCase.execute(user)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('400 while steps 1–6 are not all saved', async () => {
    profiles.findByUserId.mockResolvedValue({ currentStep: 4 });
    await expect(useCase.execute(user)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(profiles.markCompleted).not.toHaveBeenCalled();
  });

  it('400 when no area is picked', async () => {
    profiles.findByUserId.mockResolvedValue({ currentStep: 7, areas: [] });
    await expect(useCase.execute(user)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(profiles.markCompleted).not.toHaveBeenCalled();
  });

  it('marks the profile completed once step 6 is saved', async () => {
    profiles.findByUserId.mockResolvedValue({
      currentStep: 7,
      areas: [{ id: 'toronto' }],
    });
    profiles.markCompleted.mockResolvedValue({ completedAt: new Date() });

    await useCase.execute(user);
    expect(profiles.markCompleted).toHaveBeenCalledWith('u1');
  });
});
