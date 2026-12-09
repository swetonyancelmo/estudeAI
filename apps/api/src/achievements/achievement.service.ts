import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource, EntityManager } from 'typeorm';
import type {
  AchievementSummaryDto,
  ProfileDto,
  PublicAchievementDto,
  TargetArea,
} from '@estudeai/shared-types';
import { AREA_TITLES } from '../sharing/public-roadmap';
import {
  achievementsReached,
  cleanPublicName,
  newVerificationCode,
  normalizeCode,
} from './achievement-rules';

/** Roadmap como o `toggleTopic` já tem em memória. */
export interface CompletedRoadmap {
  id: string;
  userId: string;
  targetArea: TargetArea;
  trackSlug: string | null;
  modules: {
    id: string;
    title: string;
    order: number;
    topics: { id: string; isCompleted: boolean; kind?: 'topic' | 'project' }[];
  }[];
}

interface AchievementRow {
  code: string;
  kind: 'station' | 'roadmap';
  target_area: TargetArea;
  track_title: string;
  station_title: string | null;
  station_number: number | null;
  stations_total: number;
  percent: string;
  minutes_studied: number;
  completed_at: Date;
  public_name: string | null;
}

const SELECT_PUBLIC = `
  SELECT a.code, a.kind, a.target_area, a.track_title, a.station_title,
         a.station_number, a.stations_total, a.percent, a.minutes_studied,
         a.completed_at, u.public_name
    FROM achievements a
    JOIN users u ON u.id = a.user_id`;

/**
 * Monta campo a campo (como no roadmap público): e-mail, ids e anotações
 * nunca passam. O nome vem do perfil AGORA, então apagá-lo tira o nome de
 * todas as conquistas já compartilhadas.
 */
export function toPublicAchievement(row: AchievementRow): PublicAchievementDto {
  return {
    code: row.code,
    kind: row.kind,
    targetArea: row.target_area,
    trackTitle: row.track_title,
    stationTitle: row.station_title,
    stationNumber: row.station_number,
    stationsTotal: row.stations_total,
    percent: Number(row.percent),
    minutesStudied: row.minutes_studied,
    completedAt: new Date(row.completed_at).toISOString(),
    holderName: row.public_name,
  };
}

/** C3 — conquistas ao fechar estação e rota, com página pública verificável. */
@Injectable()
export class AchievementService {
  private readonly logger = new Logger(AchievementService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * Chamado pelo toggle depois de salvar. Registra o que a etapa fechou e
   * devolve a conquista mais importante (rota > estação). Idempotente: a
   * chave (user, dedupe_key) faz marcar de novo devolver o mesmo código.
   * Falhar aqui nunca desfaz a conclusão da etapa.
   */
  async recordCompletion(
    roadmap: CompletedRoadmap,
    topicId: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<AchievementSummaryDto | null> {
    const reached = achievementsReached(roadmap.id, roadmap.modules, topicId);
    if (reached.length === 0) return null;
    try {
      const [{ minutes }] = (await manager.query(
        `SELECT COALESCE(SUM(minutes), 0)::int AS minutes
           FROM study_days WHERE user_id = $1 AND roadmap_id = $2`,
        [roadmap.userId, roadmap.id],
      )) as { minutes: number }[];
      const trackTitle = await this.trackTitle(roadmap, manager);

      let best: AchievementSummaryDto | null = null;
      for (const item of reached) {
        const code = await this.insert(manager, {
          userId: roadmap.userId,
          roadmapId: roadmap.id,
          targetArea: roadmap.targetArea,
          trackTitle,
          minutes,
          ...item,
        });
        if (!best || item.kind === 'roadmap') best = { code, kind: item.kind };
      }
      return best;
    } catch (error) {
      this.logger.error(`Conquista não registrada: ${String(error)}`);
      return null;
    }
  }

  private async trackTitle(
    roadmap: CompletedRoadmap,
    manager: EntityManager,
  ): Promise<string> {
    if (roadmap.trackSlug) {
      const rows = (await manager.query(
        `SELECT title FROM tracks WHERE slug = $1`,
        [roadmap.trackSlug],
      )) as { title: string }[];
      if (rows[0]) return rows[0].title;
    }
    return AREA_TITLES[roadmap.targetArea];
  }

  /** Insere ou devolve o código da conquista que já existe com essa chave. */
  private async insert(
    manager: EntityManager,
    a: {
      userId: string;
      roadmapId: string;
      kind: string;
      dedupeKey: string;
      targetArea: string;
      trackTitle: string;
      stationTitle: string | null;
      stationNumber: number | null;
      stationsTotal: number;
      percent: number;
      minutes: number;
    },
  ): Promise<string> {
    // Colisão de código é quase impossível; mesmo assim, tenta outro.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const rows = (await manager.query(
          `INSERT INTO achievements
             (code, user_id, roadmap_id, kind, dedupe_key, target_area, track_title,
              station_title, station_number, stations_total, percent, minutes_studied)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
           ON CONFLICT (user_id, dedupe_key)
             DO UPDATE SET dedupe_key = EXCLUDED.dedupe_key
           RETURNING code`,
          [
            newVerificationCode(),
            a.userId,
            a.roadmapId,
            a.kind,
            a.dedupeKey,
            a.targetArea,
            a.trackTitle,
            a.stationTitle,
            a.stationNumber,
            a.stationsTotal,
            a.percent,
            a.minutes,
          ],
        )) as { code: string }[];
        return rows[0].code;
      } catch (error) {
        const pg = error as { code?: string; constraint?: string };
        if (pg.code === '23505' && pg.constraint === 'UQ_achievements_code')
          continue;
        throw error;
      }
    }
    throw new Error('Não foi possível gerar um código de verificação.');
  }

  /** Página pública. Código inválido ou inexistente: o mesmo 404. */
  async findPublic(rawCode: string): Promise<PublicAchievementDto> {
    const code = normalizeCode(rawCode);
    if (!code) throw new NotFoundException();
    const rows = (await this.dataSource.query(
      `${SELECT_PUBLIC} WHERE a.code = $1`,
      [code],
    )) as AchievementRow[];
    if (!rows[0]) throw new NotFoundException();
    return toPublicAchievement(rows[0]);
  }

  async listMine(userId: string): Promise<PublicAchievementDto[]> {
    const rows = (await this.dataSource.query(
      `${SELECT_PUBLIC} WHERE a.user_id = $1 ORDER BY a.completed_at DESC`,
      [userId],
    )) as AchievementRow[];
    return rows.map(toPublicAchievement);
  }

  async getProfile(userId: string): Promise<ProfileDto> {
    const rows = (await this.dataSource.query(
      `SELECT public_name FROM users WHERE id = $1`,
      [userId],
    )) as { public_name: string | null }[];
    return { publicName: rows[0]?.public_name ?? null };
  }

  async updateProfile(userId: string, dto: ProfileDto): Promise<ProfileDto> {
    const publicName = cleanPublicName(dto.publicName);
    await this.dataSource.query(
      `UPDATE users SET public_name = $2 WHERE id = $1`,
      [userId, publicName],
    );
    return { publicName };
  }
}
