import {
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  INACTIVITY_DAY_OPTIONS,
  NOTIFICATION_CHANNELS,
  type InactivityDays,
  type NotificationChannel,
  type UpdateNotificationSettingsRequestDto,
} from '@estudeai/shared-types';

export class NotificationSettingsDto implements UpdateNotificationSettingsRequestDto {
  @IsIn(NOTIFICATION_CHANNELS)
  channel: NotificationChannel;

  @IsBoolean()
  inactivityEnabled: boolean;

  @IsIn(INACTIVITY_DAY_OPTIONS)
  inactivityDays: InactivityDays;

  @IsBoolean()
  weeklySummaryEnabled: boolean;

  @IsInt()
  @Min(0)
  @Max(23)
  sendHour: number;

  @IsString()
  @MaxLength(64)
  timezone: string;
}

export class UnsubscribeDto {
  @IsString()
  @MaxLength(128)
  token: string;
}
