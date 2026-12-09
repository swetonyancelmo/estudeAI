import { Module } from '@nestjs/common';
import { LinksModule } from '../links/links.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CronController } from './cron.controller';
import { CronSecretGuard } from './cron-secret.guard';

@Module({
  imports: [LinksModule, NotificationsModule],
  controllers: [CronController],
  providers: [CronSecretGuard],
})
export class CronModule {}
