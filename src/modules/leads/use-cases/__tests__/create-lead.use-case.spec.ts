import { Test } from '@nestjs/testing';
import type { AuthUser } from '../../../../common/types/auth-user.js';
import { LeadsRepository } from '../../repositories/leads.repository.js';
import { CreateLeadUseCase } from '../create-lead.use-case.js';

describe('CreateLeadUseCase', () => {
  const authUser: AuthUser = {
    id: '11111111-1111-4111-8111-111111111111',
    firebaseUid: 'firebase-uid-1',
    email: 'owner@example.com',
    emailVerified: true,
  };

  const leads = { create: vi.fn() };
  let useCase: CreateLeadUseCase;

  beforeEach(async () => {
    vi.resetAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        CreateLeadUseCase,
        { provide: LeadsRepository, useValue: leads },
      ],
    }).compile();

    useCase = moduleRef.get(CreateLeadUseCase);
  });

  it('normalizes contacts and assigns the current user as owner', async () => {
    await useCase.execute(authUser, {
      name: 'John Doe',
      email: '  John.Doe@Example.COM ',
      phone: '+1 (416) 555-0123',
    });

    expect(leads.create).toHaveBeenCalledWith({
      name: 'John Doe',
      email: 'john.doe@example.com',
      phone: '4165550123',
      ownerId: authUser.id,
    });
  });
});
