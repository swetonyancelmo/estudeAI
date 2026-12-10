import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module';
import { RefreshToken } from './entities/refresh-token.entity';
import { EmailToken } from './entities/email-token.entity';
import { EmailVerificationService } from './email-verification.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { LocalStrategy } from './strategies/local.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import { GoogleController } from './google/google.controller';
import { GoogleAuthService } from './google/google-auth.service';
import { googleStrategyProvider } from './google/google.strategy';

@Module({
  imports: [
    UsersModule,
    PassportModule,
    NotificationsModule,
    TypeOrmModule.forFeature([RefreshToken, EmailToken]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      imports: [ConfigModule],
      useFactory: (config: ConfigService): JwtModuleOptions => ({
        secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        signOptions: {
          // TTL vem de env como string (ex.: '15m'); o tipo do jsonwebtoken é um template literal.
          expiresIn: config.get<string>('JWT_ACCESS_TTL', '15m') as NonNullable<
            JwtModuleOptions['signOptions']
          >['expiresIn'],
        },
      }),
    }),
  ],
  controllers: [AuthController, GoogleController],
  providers: [
    AuthService,
    EmailVerificationService,
    LocalStrategy,
    JwtStrategy,
    GoogleAuthService,
    googleStrategyProvider,
  ],
})
export class AuthModule {}
