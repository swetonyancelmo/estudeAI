import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

/**
 * Um registro por refresh token emitido. Guardamos apenas o SHA-256 do token
 * (nunca o valor em texto puro): um vazamento do banco não revela tokens usáveis.
 * A rotação revoga o registro anterior e cria um novo a cada /auth/refresh.
 */
@Entity('refresh_tokens')
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', name: 'token_hash', unique: true })
  tokenHash: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, (user) => user.refreshTokens, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  /** Cópia de `users.session_version` no momento em que a sessão foi aberta. */
  @Column({ type: 'int', name: 'session_version', default: 0 })
  sessionVersion: number;

  /** Um login = uma família; cada rotação continua na mesma família. */
  @Column({ type: 'uuid', name: 'family_id' })
  familyId: string;

  /**
   * Quando o token foi trocado por outro (rotação) ou encerrado. Fica gravado
   * até expirar: apresentar de novo um token revogado é sinal de roubo.
   */
  @Column({ type: 'timestamptz', name: 'revoked_at', nullable: true })
  revokedAt: Date | null;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
