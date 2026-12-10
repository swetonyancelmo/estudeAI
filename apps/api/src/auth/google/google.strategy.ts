import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy, StrategyOptions } from 'passport-google-oauth20';
import type { GoogleProfile } from './google-auth.service';
import { GoogleStateStore } from './google-state.store';

/** As três variáveis juntas ligam o login com Google; sem elas as rotas dão 404. */
export function isGoogleConfigured(config: ConfigService): boolean {
  return [
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'GOOGLE_CALLBACK_URL',
  ].every((key) => !!config.get<string>(key));
}

export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    super({
      clientID: config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      clientSecret: config.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
      callbackURL: config.getOrThrow<string>('GOOGLE_CALLBACK_URL'),
      scope: ['openid', 'email'],
      store: new GoogleStateStore(
        config.get<string>('NODE_ENV') === 'production',
      ),
    } as unknown as StrategyOptions);
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): GoogleProfile {
    return {
      googleId: profile.id,
      email: profile._json.email ?? '',
      // Só o booleano `true` vale.
      emailVerified: profile._json.email_verified === true,
    };
  }
}

/** A estratégia exige credenciais no construtor, então só nasce se houver. */
export const googleStrategyProvider: Provider = {
  provide: GoogleStrategy,
  inject: [ConfigService],
  useFactory: (config: ConfigService) =>
    isGoogleConfigured(config) ? new GoogleStrategy(config) : null,
};
