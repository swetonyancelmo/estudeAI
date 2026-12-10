import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { normalizeEmail } from '@estudeai/shared-types';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  /** O e-mail é gravado normalizado, então a busca normaliza também (V1). */
  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email: normalizeEmail(email) },
    });
  }

  findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  findByGoogleId(googleId: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { googleId } });
  }

  /**
   * O cadastro por senha guarda o e-mail como foi digitado. Prefere a grafia
   * exata; entre variações de maiúsculas, a conta mais antiga.
   */
  async findByEmailIgnoringCase(email: string): Promise<User | null> {
    return (
      (await this.findByEmail(email)) ??
      this.usersRepository
        .createQueryBuilder('user')
        .where('LOWER(user.email) = LOWER(:email)', { email })
        .orderBy('user.createdAt', 'ASC')
        .getOne()
    );
  }

  /** Conta por senha, criada só depois que o link do cadastro foi aberto. */
  createVerified(email: string, passwordHash: string): Promise<User> {
    const user = this.usersRepository.create({
      email: normalizeEmail(email),
      passwordHash,
      emailVerifiedAt: new Date(),
    });
    return this.usersRepository.save(user);
  }

  /** O Google já confirmou o e-mail (`email_verified`). */
  createFromGoogle(email: string, googleId: string): Promise<User> {
    const user = this.usersRepository.create({
      email: normalizeEmail(email),
      googleId,
      passwordHash: null,
      emailVerifiedAt: new Date(),
    });
    return this.usersRepository.save(user);
  }

  /**
   * Liga a conta Google a uma conta que já existia por senha. O cadastro não
   * verifica e-mail, então quem criou a conta pode não ser o dono dele: a senha
   * é apagada e toda sessão aberta cai. Tudo ou nada.
   */
  linkGoogle(userId: string, googleId: string): Promise<User> {
    return this.usersRepository.manager.transaction(async (manager) => {
      await manager.update(
        User,
        { id: userId, googleId: IsNull() },
        {
          googleId,
          passwordHash: null,
          emailVerifiedAt: () => 'COALESCE(email_verified_at, now())',
          sessionVersion: () => 'session_version + 1',
        },
      );
      await manager.delete(RefreshToken, { userId });
      // Se outra requisição vinculou primeiro com outro Google, isto falha.
      return manager.findOneByOrFail(User, { id: userId, googleId });
    });
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.usersRepository.update(
      { id: userId, emailVerifiedAt: IsNull() },
      { emailVerifiedAt: new Date() },
    );
  }
}
