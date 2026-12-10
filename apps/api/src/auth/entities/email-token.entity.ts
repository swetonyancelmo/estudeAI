import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

/**
 * - `signup`: cadastro pendente. Guarda o hash da senha escolhida; a conta só
 *   nasce quando o dono da caixa abre o link e digita essa senha.
 * - `confirm`: confirmação do e-mail de uma conta que já existia.
 * - `notice`: só marca que avisamos "você já tem conta" a este e-mail, para
 *   não mandar o aviso mais de uma vez por hora.
 */
export type EmailTokenPurpose = 'signup' | 'confirm' | 'notice';

/** Só o SHA-256 do token vai para o banco, como no refresh token. */
@Entity('email_tokens')
export class EmailToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 16 })
  purpose: EmailTokenPurpose;

  @Column({ type: 'varchar' })
  email: string;

  @Column({ type: 'uuid', name: 'user_id', nullable: true })
  userId: string | null;

  @Column({ type: 'varchar', name: 'password_hash', nullable: true })
  passwordHash: string | null;

  @Column({ type: 'varchar', name: 'token_hash', unique: true })
  tokenHash: string;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
