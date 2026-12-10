import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { RefreshToken } from '../../auth/entities/refresh-token.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Sempre em minúsculas (`normalizeEmail`); índice único em LOWER(email). */
  @Column({ type: 'varchar', unique: true })
  email: string;

  /** Nulo em conta que entra só pelo Google. */
  @Column({ type: 'varchar', name: 'password_hash', nullable: true })
  passwordHash: string | null;

  @Column({ type: 'varchar', name: 'google_id', nullable: true, unique: true })
  googleId: string | null;

  /**
   * Quando o dono do e-mail provou que é dele (link do cadastro ou Google).
   * Nulo em conta antiga, criada antes da verificação existir.
   */
  @Column({ type: 'timestamptz', name: 'email_verified_at', nullable: true })
  emailVerifiedAt: Date | null;

  /** Sobe quando as credenciais mudam: sessões com versão antiga deixam de valer. */
  @Column({ type: 'int', name: 'session_version', default: 0 })
  sessionVersion: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany(() => RefreshToken, (token) => token.user)
  refreshTokens: RefreshToken[];
}
