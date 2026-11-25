import { Test } from '@nestjs/testing';
import type { AuthUser } from '../../../../common/types/auth-user.js';
import { GetMeUseCase } from '../../../users/use-cases/get-me.use-case.js';
import { LeadsRepository } from '../../repositories/leads.repository.js';
import { LeadNormalizerService } from '../../services/lead-normalizer.service.js';
import { CreateLeadUseCase } from '../create-lead.use-case.js';

describe('CreateLeadUseCase', () => {
  const authUser: AuthUser = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'owner@example.com',
    role: 'authenticated',
  };

  const leads = { create: vi.fn() };
  const getMe = { execute: vi.fn() };
  let useCase: CreateLeadUseCase;

  beforeEach(async () => {
    vi.resetAllMocks();
    leads.create.mockImplementation(async (data) => ({
      id: 'lead-1',
      ...data,
    }));

    const moduleRef = await Test.createTestingModule({
      providers: [
        CreateLeadUseCase,
        LeadNormalizerService,
        { provide: LeadsRepository, useValue: leads },
        { provide: GetMeUseCase, useValue: getMe },
      ],
    }).compile();

    useCase = moduleRef.get(CreateLeadUseCase);
  });

  it('ensures owner profile exists before creating the lead', async () => {
    await useCase.execute(authUser, { name: 'Acme' });

    expect(getMe.execute).toHaveBeenCalledWith(authUser);
    expect(getMe.execute.mock.invocationCallOrder[0]).toBeLessThan(
      leads.create.mock.invocationCallOrder[0],
    );
  });

  it('normalizes contacts and assigns the current user as owner', async () => {
    const lead = await useCase.execute(authUser, {
      name: 'John Doe',
      email: '  John.Doe@Example.COM ',
      phone: '+7 (999) 123-45-67',
    });

    expect(leads.create).toHaveBeenCalledWith({
      name: 'John Doe',
      email: 'john.doe@example.com',
      phone: '+79991234567',
      ownerId: authUser.id,
    });
    expect(lead.ownerId).toBe(authUser.id);
  });
});
