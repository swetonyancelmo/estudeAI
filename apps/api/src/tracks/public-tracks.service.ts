import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  TRACK_CATALOG,
  findTrack,
  type PublicProjectDto,
  type PublicProjectSummaryDto,
  type PublicTrackDto,
  type PublicTrackModuleDto,
  type PublicTrackSummaryDto,
  type TrackCatalogEntry,
  type TrackSlug,
} from '@estudeai/shared-types';
import { Track } from './entities/track.entity';

const RELATIONS = { modules: { topics: true } };

const byOrder = <T extends { order: number }>(items: T[]) =>
  [...items].sort((a, b) => a.order - b.order);

/** Trilha em produção não aparece aqui nem por link direto. */
const isPublic = (slug: string) => findTrack(slug)?.published === true;

/**
 * Trilhas a que o slug de um projeto (`<trilha>-<módulo>`) pode pertencer. Os
 * dois lados têm hífen, então `backend-java-apis` casa com `backend-java` e com
 * `backend`: a mais específica vem primeiro.
 */
export function projectTrackCandidates(
  slug: string,
  catalog: readonly TrackCatalogEntry[] = TRACK_CATALOG,
): string[] {
  return catalog
    .filter((track) => track.published && slug.startsWith(`${track.slug}-`))
    .map((track) => track.slug)
    .sort((a, b) => b.length - a.length);
}

/**
 * Monta o contrato público campo a campo: nada da entidade passa por
 * espalhamento, então uma coluna nova não vaza sem alguém escrevê-la aqui.
 */
function toPublicModules(track: Track): PublicTrackModuleDto[] {
  return byOrder(track.modules).map((module) => ({
    slug: module.slug,
    title: module.title,
    description: module.description,
    topics: byOrder(module.topics).map((topic) => ({
      title: topic.title,
      level: topic.level,
      required: topic.required,
      estimatedHours: topic.estimatedHours,
    })),
    project: {
      title: module.projectTitle,
      description: module.projectDescription,
      estimatedHours: module.projectHours,
    },
  }));
}

function toSummary(
  track: Track,
  modules: PublicTrackModuleDto[],
): PublicTrackSummaryDto {
  const topics = modules.flatMap((module) => module.topics);
  return {
    slug: track.slug as TrackSlug,
    area: findTrack(track.slug)!.area,
    title: track.title,
    description: track.description,
    moduleCount: modules.length,
    topicCount: topics.length,
    projectCount: modules.length,
    totalHours:
      topics.reduce((sum, topic) => sum + topic.estimatedHours, 0) +
      modules.reduce((sum, module) => sum + module.project.estimatedHours, 0),
  };
}

function toProjectSummaries(track: Track): PublicProjectSummaryDto[] {
  return byOrder(track.modules).map((module, index) => ({
    slug: `${track.slug}-${module.slug}`,
    trackSlug: track.slug as TrackSlug,
    area: findTrack(track.slug)!.area,
    moduleSlug: module.slug,
    moduleTitle: module.title,
    stationNumber: index + 1,
    title: module.projectTitle,
    description: module.projectDescription,
    estimatedHours: module.projectHours,
  }));
}

/** Catálogo das trilhas para as páginas públicas (sem login). */
@Injectable()
export class PublicTracksService {
  constructor(
    @InjectRepository(Track) private readonly tracks: Repository<Track>,
  ) {}

  async list(): Promise<PublicTrackSummaryDto[]> {
    const rows = await this.allInProductOrder();
    return rows.map((track) => toSummary(track, toPublicModules(track)));
  }

  async listProjects(): Promise<PublicProjectSummaryDto[]> {
    const rows = await this.allInProductOrder();
    return rows.flatMap(toProjectSummaries);
  }

  /** O slug é `<trilha>-<módulo>`; nomes de módulo se repetem entre trilhas. */
  async findProject(slug: string): Promise<PublicProjectDto> {
    for (const trackSlug of projectTrackCandidates(slug)) {
      const track = await this.tracks.findOne({
        where: { slug: trackSlug },
        relations: { modules: true },
      });
      const summary =
        track && toProjectSummaries(track).find((item) => item.slug === slug);
      if (!summary) continue;

      const module = track.modules.find((m) => m.slug === summary.moduleSlug);
      const guide = module?.projectGuide;
      return {
        ...summary,
        guide: guide
          ? {
              deliverables: guide.deliverables,
              steps: guide.steps,
              doneWhen: guide.doneWhen,
            }
          : null,
      };
    }
    throw new NotFoundException('Projeto não encontrado.');
  }

  private async allInProductOrder(): Promise<Track[]> {
    const rows = await this.tracks.find({ relations: RELATIONS });
    const position = (slug: string) =>
      TRACK_CATALOG.findIndex((track) => track.slug === slug);
    return rows
      .filter((track) => isPublic(track.slug))
      .sort((a, b) => position(a.slug) - position(b.slug));
  }

  async findBySlug(slug: string): Promise<PublicTrackDto> {
    const track = isPublic(slug)
      ? await this.tracks.findOne({ where: { slug }, relations: RELATIONS })
      : null;
    if (!track) throw new NotFoundException('Trilha não encontrada.');
    const modules = toPublicModules(track);
    return { ...toSummary(track, modules), modules };
  }
}
