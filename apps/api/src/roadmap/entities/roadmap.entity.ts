import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type {
  RoadmapStatus,
  TargetArea,
  WizardAnswers,
} from '@estudeai/shared-types';
import { User } from '../../users/entities/user.entity';
import { Module } from './module.entity';

/**
 * FR-03.2 — roadmap de UM usuário. Não confundir com `RoadmapTemplate`: aquele
 * é cache genérico por critério do wizard (compartilhado entre usuários, sem
 * progresso); este é a instância pessoal, criada COPIANDO o conteúdo do
 * template/Gemini. Progresso (FR-03.3) vive nos Topics desta árvore, então
 * marcar um tópico jamais toca no cache compartilhado.
 */
@Entity('roadmaps')
export class Roadmap {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('IDX_roadmaps_user_id')
  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'varchar', name: 'target_area' })
  targetArea: TargetArea;

  @Column({ type: 'text' })
  justification: string;

  @Column({ type: 'varchar', default: 'active' })
  status: RoadmapStatus;

  /** Trilha curada de origem. Nulo nos roadmaps anteriores às trilhas. */
  @Column({ type: 'varchar', name: 'track_slug', nullable: true })
  trackSlug: string | null;

  /** Respostas do wizard que geraram este roadmap. Nulo nos antigos. */
  @Column({ type: 'jsonb', nullable: true })
  answers: WizardAnswers | null;

  /**
   * `cascade: ['insert']` é o que permite gravar roadmap + módulos + tópicos
   * numa única chamada a save(), dentro de uma transação só. O ON DELETE
   * CASCADE da migration cuida do lado da remoção (no banco, não na aplicação).
   */
  @OneToMany(() => Module, (module) => module.roadmap, { cascade: ['insert'] })
  modules: Module[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  /**
   * C1 — link público. Slug aleatório criado na primeira publicação e mantido
   * ao despublicar (republicar devolve o mesmo link). Público só com
   * `isPublic`: slug sozinho não abre nada.
   */
  @Column({ type: 'varchar', name: 'share_slug', nullable: true })
  shareSlug: string | null;

  @Column({ type: 'boolean', name: 'is_public', default: false })
  isPublic: boolean;

  /** Mostrar o % concluído na página pública. */
  @Column({ type: 'boolean', name: 'share_progress', default: true })
  shareProgress: boolean;

  @Column({ type: 'timestamptz', name: 'published_at', nullable: true })
  publishedAt: Date | null;
}
