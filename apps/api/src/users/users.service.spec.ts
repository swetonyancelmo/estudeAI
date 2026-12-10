import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';

describe('UsersService', () => {
  let service: UsersService;
  let repo: {
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };

  beforeEach(async () => {
    repo = {
      findOne: jest.fn(),
      create: jest.fn((v) => v),
      save: jest.fn((v) => Promise.resolve({ id: 'user-1', ...v })),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repo },
      ],
    }).compile();

    service = moduleRef.get(UsersService);
  });

  it('findByEmail normaliza o e-mail antes de buscar (V1)', async () => {
    repo.findOne.mockResolvedValue(null);
    await service.findByEmail('  Dev@Estude.AI ');
    expect(repo.findOne).toHaveBeenCalledWith({
      where: { email: 'dev@estude.ai' },
    });
  });

  it('createVerified grava o e-mail normalizado e já confirmado', async () => {
    const user = await service.createVerified('Dev@Estude.ai', 'hashed');
    expect(repo.create).toHaveBeenCalledWith({
      email: 'dev@estude.ai',
      passwordHash: 'hashed',
      emailVerifiedAt: expect.any(Date),
    });
    expect(repo.save).toHaveBeenCalled();
    expect(user.id).toBe('user-1');
  });

  it('conta do Google nasce com o e-mail confirmado', async () => {
    await service.createFromGoogle('Dev@Estude.ai', 'g-1');
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'dev@estude.ai',
        emailVerifiedAt: expect.any(Date),
      }),
    );
  });
});
