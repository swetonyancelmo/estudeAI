import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  trackLabel,
  type PublicRoadmapDto,
  type PublicSitemapEntryDto,
  type ReportedShareDto,
  type ShareSettingsDto,
  type UpdateShareSettingsRequestDto,
} from '@estudeai/shared-types';
import { Roadmap } from '../roadmap/entities/roadmap.entity';
import { Track } from '../tracks/entities/track.entity';
import { LinkCheckService } from '../links/link-check.service';
import {
  AREA_TITLES,
  SHARE_SLUG_PATTERN,
  newShareSlug,
  toPublicRoadmap,
} from './public-roadmap';

@Injectable()
export class ShareService {
  constructor(
    @InjectRepository(Roadmap)
    private readonly roadmaps: Repository<Roadmap>,
    @InjectRepository(Track)
    private readonly tracks: Repository<Track>,
    private readonly links: LinkCheckService,
  ) {}

  /** Mesma regra do resto da API: 404 se não existe, 403 se é de outra pessoa. */
  private async owned(userId: string, roadmapId: string): Promise<Roadmap> {
    const roadmap = await this.roadmaps.findOne({ where: { id: roadmapId } });
    if (!roadmap) throw new NotFoundException('Roadmap não encontrado.');
    if (roadmap.userId !== userId) throw new ForbiddenException();
    return roadmap;
  }

  private toSettings(roadmap: Roadmap): ShareSettingsDto {
    return {
      isPublic: roadmap.isPublic,
      slug: roadmap.shareSlug,
      showProgress: roadmap.shareProgress,
      publishedAt:
        roadmap.isPublic && roadmap.publishedAt
          ? roadmap.publishedAt.toISOString()
          : null,
    };
  }

  async getSettings(
    userId: string,
    roadmapId: string,
  ): Promise<ShareSettingsDto> {
    return this.toSettings(await this.owned(userId, roadmapId));
  }

  /**
   * Publica ou despublica. A primeira publicação cria o slug; despublicar só
   * fecha o acesso (o link passa a dar 404) e republicar reabre o mesmo link.
   * Devolve também se esta chamada foi uma NOVA publicação (para métricas).
   */
  async update(
    userId: string,
    roadmapId: string,
    request: UpdateShareSettingsRequestDto,
  ): Promise<{ settings: ShareSettingsDto; published: boolean }> {
    const roadmap = await this.owned(userId, roadmapId);
    const published = request.isPublic && !roadmap.isPublic;
    if (request.showProgress !== undefined)
      roadmap.shareProgress = request.showProgress;
    if (request.isPublic) {
      roadmap.shareSlug ??= newShareSlug(roadmap.targetArea);
      if (published) roadmap.publishedAt = new Date();
    }
    roadmap.isPublic = request.isPublic;
    await this.roadmaps.save(roadmap);
    return { settings: this.toSettings(roadmap), published };
  }

  /**
   * Id do roadmap publicado com esse slug, para contar a abertura do link
   * (C4). Nulo se não existe ou não está público: aí nada é contado.
   */
  async publicRoadmapId(slug: string): Promise<string | null> {
    if (!SHARE_SLUG_PATTERN.test(slug)) return null;
    const roadmap = await this.roadmaps.findOne({
      where: { shareSlug: slug, isPublic: true },
      select: { id: true },
    });
    return roadmap?.id ?? null;
  }

  /** Página pública. Privado, despublicado ou inexistente: o mesmo 404. */
  async findPublic(slug: string): Promise<PublicRoadmapDto> {
    if (!SHARE_SLUG_PATTERN.test(slug)) throw new NotFoundException();
    const roadmap = await this.roadmaps.findOne({
      where: { shareSlug: slug, isPublic: true },
      relations: { modules: { topics: { resources: true } } },
    });
    if (!roadmap?.shareSlug || !roadmap.publishedAt)
      throw new NotFoundException();

    const track = roadmap.trackSlug
      ? await this.tracks.findOne({
          where: { slug: roadmap.trackSlug },
          select: { title: true },
        })
      : null;
    const urls = roadmap.modules.flatMap((m) =>
      m.topics.flatMap((t) => (t.resources ?? []).map((r) => r.url)),
    );
    return toPublicRoadmap(
      {
        shareSlug: roadmap.shareSlug,
        targetArea: roadmap.targetArea,
        shareProgress: roadmap.shareProgress,
        publishedAt: roadmap.publishedAt,
        modules: roadmap.modules,
      },
      track?.title ?? AREA_TITLES[roadmap.targetArea],
      trackLabel(roadmap.trackSlug, roadmap.targetArea),
      await this.links.brokenUrls(urls),
    );
  }

  /** V14 — páginas publicadas que receberam denúncia, mais recentes primeiro. */
  async reported(): Promise<ReportedShareDto[]> {
    const rows = await this.roadmaps.query<
      { slug: string; reports: string; last: Date }[]
    >(
      `SELECT r.share_slug AS slug, COUNT(*) AS reports, MAX(e.occurred_at) AS last
         FROM product_events e
         JOIN roadmaps r ON r.id = e.roadmap_id
        WHERE e.name = 'share_reported' AND r.is_public AND r.share_slug IS NOT NULL
        GROUP BY r.share_slug
        ORDER BY MAX(e.occurred_at) DESC
        LIMIT 200`,
    );
    return rows.map((row) => ({
      slug: row.slug,
      reports: Number(row.reports),
      lastReportedAt: new Date(row.last).toISOString(),
    }));
  }

  /** V14 — o admin tira do ar uma página denunciada. O dono pode republicar. */
  async unpublishBySlug(slug: string): Promise<void> {
    if (!SHARE_SLUG_PATTERN.test(slug)) throw new NotFoundException();
    const result = await this.roadmaps.update(
      { shareSlug: slug, isPublic: true },
      { isPublic: false },
    );
    if (!result.affected) throw new NotFoundException();
  }

  /** Só o que está publicado agora entra no sitemap. */
  async sitemap(): Promise<PublicSitemapEntryDto[]> {
    const rows = await this.roadmaps.find({
      where: { isPublic: true },
      select: { shareSlug: true, publishedAt: true },
      order: { publishedAt: 'DESC' },
      take: 5000,
    });
    return rows
      .filter((row) => row.shareSlug && row.publishedAt)
      .map((row) => ({
        slug: row.shareSlug!,
        lastModified: row.publishedAt!.toISOString(),
      }));
  }
}
