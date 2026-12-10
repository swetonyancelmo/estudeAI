import { Controller, Get, Param } from '@nestjs/common';
import type {
  PublicProjectDto,
  PublicProjectSummaryDto,
  PublicTrackDto,
  PublicTrackSummaryDto,
} from '@estudeai/shared-types';
import { PublicTracksService } from './public-tracks.service';

/** Rotas SEM autenticação: o catálogo curado, sem quiz nem solução. */
@Controller('public/tracks')
export class PublicTracksController {
  constructor(private readonly tracks: PublicTracksService) {}

  @Get()
  list(): Promise<PublicTrackSummaryDto[]> {
    return this.tracks.list();
  }

  @Get(':slug')
  findOne(@Param('slug') slug: string): Promise<PublicTrackDto> {
    return this.tracks.findBySlug(slug);
  }
}

/** Os projetos das trilhas, para as páginas `/projetos`. */
@Controller('public/projects')
export class PublicProjectsController {
  constructor(private readonly tracks: PublicTracksService) {}

  @Get()
  list(): Promise<PublicProjectSummaryDto[]> {
    return this.tracks.listProjects();
  }

  @Get(':slug')
  findOne(@Param('slug') slug: string): Promise<PublicProjectDto> {
    return this.tracks.findProject(slug);
  }
}
