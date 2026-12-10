import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  NotFoundException,
  Optional,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type {
  PublicRoadmapDto,
  PublicSitemapEntryDto,
  ShareSettingsDto,
} from '@estudeai/shared-types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { EventsService } from '../events/events.service';
import { UpdateShareDto } from './dto/update-share.dto';
import { ShareService } from './share.service';

/** Controle "Compartilhar" do dono (C1). */
@Controller('roadmap')
@UseGuards(JwtAuthGuard)
export class ShareController {
  constructor(
    private readonly shares: ShareService,
    @Optional() private readonly events?: EventsService,
  ) {}

  @Get(':id/share')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ShareSettingsDto> {
    return this.shares.getSettings(user.id, id);
  }

  @Put(':id/share')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateShareDto,
  ): Promise<ShareSettingsDto> {
    const { settings, published } = await this.shares.update(user.id, id, dto);
    if (published) {
      await this.events?.track('roadmap_published', {
        userId: user.id,
        roadmapId: id,
        dedupeKey: id,
      });
    }
    return settings;
  }
}

/** Rotas SEM autenticação: só leem o que a pessoa escolheu publicar. */
@Controller('public')
export class PublicController {
  private readonly logger = new Logger(PublicController.name);

  constructor(
    private readonly shares: ShareService,
    @Optional() private readonly events?: EventsService,
  ) {}

  @Get('roadmaps/:slug')
  roadmap(@Param('slug') slug: string): Promise<PublicRoadmapDto> {
    if (slug.length > 64) throw new NotFoundException();
    return this.shares.findPublic(slug);
  }

  /**
   * C4 — abertura do link público, mandada pela página (uma vez por sessão do
   * navegador). Grava só o roadmap e a hora: nada de IP ou navegador.
   */
  @Post('roadmaps/:slug/view')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async view(@Param('slug') slug: string): Promise<void> {
    if (slug.length > 64) return;
    const roadmapId = await this.shares.publicRoadmapId(slug);
    if (roadmapId) await this.events?.track('share_opened', { roadmapId });
  }

  /**
   * V14 — denúncia de página pública, sem login. Só registra (roadmap e
   * hora) para o admin revisar: denúncia sozinha não despublica nada, senão
   * qualquer um derrubaria a página dos outros.
   */
  @Post('roadmaps/:slug/report')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  async report(@Param('slug') slug: string): Promise<void> {
    if (slug.length > 64) return;
    const roadmapId = await this.shares.publicRoadmapId(slug);
    if (!roadmapId) return;
    this.logger.warn(`Página pública denunciada: ${slug}`);
    await this.events?.track('share_reported', { roadmapId });
  }

  @Get('sitemap')
  sitemap(): Promise<PublicSitemapEntryDto[]> {
    return this.shares.sitemap();
  }
}
