import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { buildTypeOrmConfig } from './config/typeorm.config';
import { HealthModule } from './health/health.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { RoadmapModule } from './roadmap/roadmap.module';
import { TracksModule } from './tracks/tracks.module';
import { DocsModule } from './docs/docs.module';
import { LinksModule } from './links/links.module';
import { AdminModule } from './admin/admin.module';
import { CronModule } from './cron/cron.module';
import { SharingModule } from './sharing/sharing.module';
import { NotificationsModule } from './notifications/notifications.module';
import { EventsModule } from './events/events.module';
import { PortfolioModule } from './portfolio/portfolio.module';
import { accountThrottler } from './common/account-throttle';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: buildTypeOrmConfig,
    }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60000, // 1 minuto
        limit: 100, // Máximo 100 requisições
      },
      accountThrottler,
    ]),
    HealthModule,
    UsersModule,
    AuthModule,
    RoadmapModule,
    TracksModule,
    DocsModule,
    LinksModule,
    AdminModule,
    CronModule,
    SharingModule,
    NotificationsModule,
    EventsModule,
    PortfolioModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
