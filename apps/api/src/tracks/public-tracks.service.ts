import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  TARGET_AREAS,
  type PublicTrackDto,
  type PublicTrackModuleDto,
  type PublicTrackSummaryDto,
  type TargetArea,
} from '@estudeai/shared-types';
import { Track } from './entities/track.entity';

const RELATIONS = { modules: { topics: true } };

const byOrder = <T extends { order: number }>(items: T[]) =>
  [...items].sort((a, b) => a.order - b.order);

const isTrackSlug = (value: string): value is TargetArea =>
  (TARGET_AREAS as readonly string[]).includes(value);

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
    slug: track.slug as TargetArea,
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

/** Catálogo das trilhas para as páginas públicas (sem login). */
@Injectable()
export class PublicTracksService {
  constructor(
    @InjectRepository(Track) private readonly tracks: Repository<Track>,
  ) {}

  async list(): Promise<PublicTrackSummaryDto[]> {
    const rows = await this.tracks.find({ relations: RELATIONS });
    const position = (slug: string) =>
      (TARGET_AREAS as readonly string[]).indexOf(slug);
    return rows
      .filter((track) => isTrackSlug(track.slug))
      .sort((a, b) => position(a.slug) - position(b.slug))
      .map((track) => toSummary(track, toPublicModules(track)));
  }

  async findBySlug(slug: string): Promise<PublicTrackDto> {
    const track = isTrackSlug(slug)
      ? await this.tracks.findOne({ where: { slug }, relations: RELATIONS })
      : null;
    if (!track) throw new NotFoundException('Trilha não encontrada.');
    const modules = toPublicModules(track);
    return { ...toSummary(track, modules), modules };
  }
}
