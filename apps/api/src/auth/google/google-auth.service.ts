import { Injectable, Optional } from '@nestjs/common';
import type { GoogleAuthErrorCode } from '@estudeai/shared-types';
import { EventsService } from '../../events/events.service';
import { UsersService } from '../../users/users.service';
import { AuthService, IssuedSession } from '../auth.service';

/** O que aproveitamos do perfil devolvido pelo Google. */
export interface GoogleProfile {
  /** `sub`: identificador estável da conta, mesmo que o e-mail mude. */
  googleId: string;
  email: string;
  emailVerified: boolean;
}

export class GoogleAuthError extends Error {
  constructor(readonly code: GoogleAuthErrorCode) {
    super(code);
  }
}

@Injectable()
export class GoogleAuthService {
  constructor(
    private readonly users: UsersService,
    private readonly auth: AuthService,
    @Optional() private readonly events?: EventsService,
  ) {}

  async signIn(profile: GoogleProfile): Promise<IssuedSession> {
    // Sem verificação, o e-mail não prova nada: não cria nem vincula conta.
    if (!profile.emailVerified || !profile.email) {
      throw new GoogleAuthError('google-email');
    }

    const known = await this.users.findByGoogleId(profile.googleId);
    if (known) {
      return this.auth.login(known);
    }

    const email = profile.email.toLowerCase();
    const existing = await this.users.findByEmailIgnoringCase(email);
    if (existing) {
      if (existing.googleId) {
        throw new GoogleAuthError('google-conta');
      }
      return this.auth.login(
        await this.users.linkGoogle(existing.id, profile.googleId),
      );
    }

    const created = await this.users.createFromGoogle(email, profile.googleId);
    await this.events?.track('signup', {
      userId: created.id,
      dedupeKey: created.id,
    });
    return this.auth.login(created);
  }
}
