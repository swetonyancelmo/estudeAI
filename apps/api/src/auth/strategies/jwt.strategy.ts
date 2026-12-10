import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';

export interface JwtPayload {
  sub: string;
  email: string;
  /** `users.session_version` na emissão (V5). */
  sv: number;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  emailVerified: boolean;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    // Garante que o usuário do token ainda existe (ex.: conta removida) e que
    // a sessão não foi encerrada depois da emissão (vínculo com o Google).
    // Token sem `sv` é de antes desta regra: vale como versão 0.
    const user = await this.usersService.findById(payload.sub);
    if (!user || (payload.sv ?? 0) !== user.sessionVersion) {
      throw new UnauthorizedException();
    }
    return {
      id: user.id,
      email: user.email,
      emailVerified: user.emailVerifiedAt != null,
    };
  }
}
