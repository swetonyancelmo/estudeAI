import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type {
  AuthResponse,
  RegisterResponse,
  UserDto,
} from '@estudeai/shared-types';
import { AuthService, toUserDto } from './auth.service';
import { EmailVerificationService } from './email-verification.service';
import { ConfirmEmailDto, ConfirmSignupDto } from './dto/confirm.dto';
import { SameOriginGuard } from './guards/same-origin.guard';
import {
  clearRefreshCookie,
  REFRESH_COOKIE,
  setRefreshCookie,
} from './refresh-cookie';
import { RegisterDto } from './dto/register.dto';

import { Throttle } from '@nestjs/throttler';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import type { AuthenticatedUser } from './strategies/jwt.strategy';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';

@Controller('auth')
@UseGuards(SameOriginGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly verification: EmailVerificationService,
    private readonly usersService: UsersService,
    private readonly config: ConfigService,
  ) {}

  /**
   * V2/V10 — não cria conta nem abre sessão: manda o link para o e-mail. A
   * resposta é a mesma para e-mail novo e para e-mail que já tem conta.
   */
  @Throttle({ default: { limit: 10, ttl: 900000 } })
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  async register(@Body() dto: RegisterDto): Promise<RegisterResponse> {
    await this.verification.requestSignup(dto.email, dto.password);
    return { status: 'pending' };
  }

  /** Link do cadastro aberto + senha do cadastro: cria a conta e entra. */
  @Throttle({ default: { limit: 10, ttl: 900000 } })
  @Post('signup/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmSignup(
    @Body() dto: ConfirmSignupDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const user = await this.verification.confirmSignup(dto.token, dto.password);
    const session = await this.authService.signupSession(user);
    setRefreshCookie(res, session, this.config);
    return session.response;
  }

  /** Conta antiga sem e-mail confirmado: pede o link. */
  @Throttle({ default: { limit: 3, ttl: 3_600_000 } })
  @Post('email/confirm-request')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  requestEmailConfirmation(
    @CurrentUser() current: AuthenticatedUser,
  ): Promise<void> {
    return this.verification.requestConfirmation(current.id);
  }

  @Throttle({ default: { limit: 10, ttl: 900000 } })
  @Post('email/confirm')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  confirmEmail(
    @CurrentUser() current: AuthenticatedUser,
    @Body() dto: ConfirmEmailDto,
  ): Promise<void> {
    return this.verification.confirmEmail(current.id, dto.token);
  }

  @Throttle({ default: { limit: 10, ttl: 900000 } })
  @Post('login')
  @UseGuards(LocalAuthGuard)
  @HttpCode(HttpStatus.OK)
  async login(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    // A LocalStrategy anexa a entidade User completa ao request.
    const session = await this.authService.login(req.user as User);
    setRefreshCookie(res, session, this.config);
    return session.response;
  }

  // O refresh roda a cada carregamento de página (o access token vive só em
  // memória), então não pode ter o limite apertado do login: 10 a cada 15 min
  // deslogava quem recarregava ou dividia IP. Força bruta aqui não é risco (o
  // token tem 256 bits aleatórios); o limite só segura abuso de volume.
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const rawToken = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (!rawToken) {
      // Sem cookie não há sessão a renovar.
      throw new UnauthorizedException('Sessão não encontrada.');
    }
    const session = await this.authService.refresh(rawToken);
    setRefreshCookie(res, session, this.config);
    return session.response;
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const rawToken = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    await this.authService.logout(rawToken);
    clearRefreshCookie(res, this.config);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() current: AuthenticatedUser): Promise<UserDto> {
    const user = await this.usersService.findById(current.id);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }
    return toUserDto(user);
  }
}
