import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type {
  NotificationSettingsDto as SettingsDto,
  UnsubscribeResultDto,
} from '@estudeai/shared-types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import {
  NotificationSettingsDto,
  UnsubscribeDto,
} from './dto/notification-settings.dto';
import { NotificationSettingsService } from './notification-settings.service';
import { ReminderService } from './reminder.service';

/** C2 — preferências de lembrete da própria conta. */
@Controller('me/notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly settings: NotificationSettingsService,
    private readonly reminders: ReminderService,
  ) {}

  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<SettingsDto> {
    return this.settings.get(user.id);
  }

  @Put()
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: NotificationSettingsDto,
  ): Promise<SettingsDto> {
    return this.settings.update(user.id, dto);
  }

  /** Manda um lembrete de exemplo para o próprio e-mail. */
  @Throttle({ default: { limit: 3, ttl: 3_600_000 } })
  @Post('test')
  @HttpCode(HttpStatus.NO_CONTENT)
  test(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.reminders.sendTest(user.id);
  }
}

/** Descadastro sem login, pelo token do e-mail. */
@Controller('public/unsubscribe')
export class UnsubscribeController {
  constructor(private readonly settings: NotificationSettingsService) {}

  /** Página /email/descadastrar do web. */
  @Post()
  @HttpCode(HttpStatus.OK)
  async unsubscribe(
    @Body() dto: UnsubscribeDto,
  ): Promise<UnsubscribeResultDto> {
    await this.settings.unsubscribe(dto.token);
    return { ok: true };
  }

  /** One-click do cliente de e-mail (List-Unsubscribe-Post, RFC 8058). */
  @Post(':token')
  @HttpCode(HttpStatus.OK)
  async oneClick(@Param('token') token: string): Promise<UnsubscribeResultDto> {
    await this.settings.unsubscribe(token);
    return { ok: true };
  }
}
