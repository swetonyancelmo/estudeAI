import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import type {
  PublicRoadmapDto,
  PublicSitemapEntryDto,
  ShareSettingsDto,
} from '@estudeai/shared-types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { UpdateShareDto } from './dto/update-share.dto';
import { ShareService } from './share.service';

/** Controle "Compartilhar" do dono (C1). */
@Controller('roadmap')
@UseGuards(JwtAuthGuard)
export class ShareController {
  constructor(private readonly shares: ShareService) {}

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
    const { settings } = await this.shares.update(user.id, id, dto);
    return settings;
  }
}

/** Rotas SEM autenticação: só leem o que a pessoa escolheu publicar. */
@Controller('public')
export class PublicController {
  constructor(private readonly shares: ShareService) {}

  @Get('roadmaps/:slug')
  roadmap(@Param('slug') slug: string): Promise<PublicRoadmapDto> {
    if (slug.length > 64) throw new NotFoundException();
    return this.shares.findPublic(slug);
  }

  @Get('sitemap')
  sitemap(): Promise<PublicSitemapEntryDto[]> {
    return this.shares.sitemap();
  }
}
