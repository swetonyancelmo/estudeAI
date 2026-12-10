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

  @Column({ type: 'varchar', unique: true })
  email: string;

  /** Nulo em conta que entra só pelo Google. */
  @Column({ type: 'varchar', name: 'password_hash', nullable: true })
  passwordHash: string | null;

  @Column({ type: 'varchar', name: 'google_id', nullable: true, unique: true })
  googleId: string | null;

  /** Sobe quando as credenciais mudam: sessões com versão antiga deixam de valer. */
  @Column({ type: 'int', name: 'session_version', default: 0 })
  sessionVersion: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany(() => RefreshToken, (token) => token.user)
  refreshTokens: RefreshToken[];
}
