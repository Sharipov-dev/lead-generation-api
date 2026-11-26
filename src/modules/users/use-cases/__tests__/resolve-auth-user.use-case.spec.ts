import { Test } from '@nestjs/testing';
import { UsersRepository } from '../../repositories/users.repository.js';
import { ResolveAuthUserUseCase } from '../resolve-auth-user.use-case.js';

describe('ResolveAuthUserUseCase', () => {
  const existing = {
    id: '11111111-1111-4111-8111-111111111111',
    firebaseUid: 'firebase-uid-1',
    email: 'old@example.com',
  };
  const users = {
    findByFirebaseUid: vi.fn(),
    createFromFirebase: vi.fn(),
    update: vi.fn(),
  };
  let useCase: ResolveAuthUserUseCase;

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ResolveAuthUserUseCase,
        { provide: UsersRepository, useValue: users },
      ],
    }).compile();
    useCase = moduleRef.get(ResolveAuthUserUseCase);
  });

  it('creates the user on first sign-in', async () => {
    users.findByFirebaseUid.mockResolvedValue(null);
    users.createFromFirebase.mockResolvedValue({ id: 'new-id' });

    const user = await useCase.execute({
      firebaseUid: 'firebase-uid-9',
      email: 'new@example.com',
    });

    expect(users.createFromFirebase).toHaveBeenCalledWith(
      'firebase-uid-9',
      'new@example.com',
    );
    expect(user).toEqual({ id: 'new-id' });
  });

  it('returns the existing user without writes when nothing changed', async () => {
    users.findByFirebaseUid.mockResolvedValue(existing);

    const user = await useCase.execute({
      firebaseUid: 'firebase-uid-1',
      email: 'old@example.com',
    });

    expect(user).toBe(existing);
    expect(users.createFromFirebase).not.toHaveBeenCalled();
    expect(users.update).not.toHaveBeenCalled();
  });

  it('syncs the email when it changed in Firebase', async () => {
    users.findByFirebaseUid.mockResolvedValue(existing);
    users.update.mockResolvedValue({ ...existing, email: 'new@example.com' });

    await useCase.execute({
      firebaseUid: 'firebase-uid-1',
      email: 'new@example.com',
    });

    expect(users.update).toHaveBeenCalledWith(existing.id, {
      email: 'new@example.com',
    });
  });

  it('keeps the stored email when the token has none', async () => {
    users.findByFirebaseUid.mockResolvedValue(existing);

    await useCase.execute({ firebaseUid: 'firebase-uid-1', email: null });

    expect(users.update).not.toHaveBeenCalled();
  });
});
