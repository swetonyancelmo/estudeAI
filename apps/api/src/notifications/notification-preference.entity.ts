import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import type { NotificationChannel } from '@estudeai/shared-types';

/** Preferências de lembrete de UMA pessoa (migration 1802000000000). */
@Entity('notification_preferences')
export class NotificationPreference {
  @PrimaryColumn({ type: 'uuid', name: 'user_id' })
  userId: string;

  @Column({ type: 'varchar', default: 'email' })
  channel: NotificationChannel;

  @Column({ type: 'boolean', name: 'inactivity_enabled', default: false })
  inactivityEnabled: boolean;

  @Column({ type: 'int', name: 'inactivity_days', default: 3 })
  inactivityDays: number;

  @Column({ type: 'boolean', name: 'weekly_summary_enabled', default: false })
  weeklySummaryEnabled: boolean;

  @Column({ type: 'int', name: 'send_hour', default: 19 })
  sendHour: number;

  @Column({ type: 'varchar', default: 'America/Sao_Paulo' })
  timezone: string;

  /** Vai em todo e-mail: descadastra sem login. */
  @Column({ type: 'varchar', name: 'unsubscribe_token', unique: true })
  unsubscribeToken: string;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
