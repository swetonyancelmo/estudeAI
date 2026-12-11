import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationPreference } from './notification-preference.entity';
import { NotificationSettingsService } from './notification-settings.service';
import { ReminderService } from './reminder.service';
import { Mailer } from './mailer';
import {
  NotificationsController,
  UnsubscribeController,
} from './notifications.controller';

/** C2 — lembretes por e-mail (Mailer: SMTP via Nodemailer, Resend ou outbox) com idempotência e descadastro. */
@Module({
  imports: [TypeOrmModule.forFeature([NotificationPreference])],
  controllers: [NotificationsController, UnsubscribeController],
  providers: [NotificationSettingsService, ReminderService, Mailer],
  exports: [ReminderService, Mailer],
})
export class NotificationsModule {}
