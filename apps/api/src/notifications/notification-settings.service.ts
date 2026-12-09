import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes } from 'node:crypto';
import {
  AVAILABLE_CHANNELS,
  type InactivityDays,
  type NotificationSettingsDto,
} from '@estudeai/shared-types';
import { NotificationPreference } from './notification-preference.entity';
import { isValidTimeZone } from './reminder-plan';

@Injectable()
export class NotificationSettingsService {
  constructor(
    @InjectRepository(NotificationPreference)
    private readonly prefs: Repository<NotificationPreference>,
  ) {}

  /** A linha nasce na primeira leitura: tudo desligado, com token próprio. */
  async ensure(userId: string): Promise<NotificationPreference> {
    const existing = await this.prefs.findOne({ where: { userId } });
    if (existing) return existing;
    await this.prefs
      .createQueryBuilder()
      .insert()
      .values({
        userId,
        unsubscribeToken: randomBytes(24).toString('base64url'),
      })
      .orIgnore()
      .execute();
    return this.prefs.findOneOrFail({ where: { userId } });
  }

  toDto(row: NotificationPreference): NotificationSettingsDto {
    return {
      channel: row.channel,
      inactivityEnabled: row.inactivityEnabled,
      inactivityDays: row.inactivityDays as InactivityDays,
      weeklySummaryEnabled: row.weeklySummaryEnabled,
      sendHour: row.sendHour,
      timezone: row.timezone,
    };
  }

  async get(userId: string): Promise<NotificationSettingsDto> {
    return this.toDto(await this.ensure(userId));
  }

  async update(
    userId: string,
    dto: NotificationSettingsDto,
  ): Promise<NotificationSettingsDto> {
    if (!AVAILABLE_CHANNELS.includes(dto.channel)) {
      throw new BadRequestException('Este canal ainda não está disponível.');
    }
    if (!isValidTimeZone(dto.timezone)) {
      throw new BadRequestException('Fuso horário inválido.');
    }
    const row = await this.ensure(userId);
    Object.assign(row, {
      channel: dto.channel,
      inactivityEnabled: dto.inactivityEnabled,
      inactivityDays: dto.inactivityDays,
      weeklySummaryEnabled: dto.weeklySummaryEnabled,
      sendHour: dto.sendHour,
      timezone: dto.timezone,
    });
    return this.toDto(await this.prefs.save(row));
  }

  /**
   * Descadastro pelo link do e-mail, sem login: desliga TODOS os lembretes.
   * Token desconhecido responde igual (não confirma se existe).
   */
  async unsubscribe(token: string): Promise<void> {
    if (!token || token.length > 128) return;
    await this.prefs.update(
      { unsubscribeToken: token },
      { inactivityEnabled: false, weeklySummaryEnabled: false },
    );
  }
}
