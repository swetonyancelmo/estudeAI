import { Controller, Get, Param } from '@nestjs/common';
import type {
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
