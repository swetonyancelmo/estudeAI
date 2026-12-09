import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { LinkKind, LinkStatus } from './link-checker';

/** Resultado da última checagem de uma URL (ver migration 1800000000000). */
@Entity('link_checks')
export class LinkCheck {
  @PrimaryColumn({ type: 'text' })
  url: string;

  @Column({ type: 'varchar' })
  kind: LinkKind;

  @Column({ type: 'varchar' })
  status: LinkStatus;

  @Column({ type: 'int', name: 'http_status', nullable: true })
  httpStatus: number | null;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  /** Checagens seguidas sem resposta conclusiva (rede, 5xx, bloqueio). */
  @Column({ type: 'int', default: 0 })
  failures: number;

  @Column({ type: 'timestamptz', name: 'first_broken_at', nullable: true })
  firstBrokenAt: Date | null;

  @Column({ type: 'timestamptz', name: 'checked_at' })
  checkedAt: Date;
}
