import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  LinkReportDto,
  ProductMetricsDto,
  ReportedShareDto,
} from '@estudeai/shared-types';
import { EventsService } from '../events/events.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { LinkCheckService } from '../links/link-check.service';
import { ShareService } from '../sharing/share.service';
import { AdminGuard } from './admin.guard';

/** Área interna: só e-mails de ADMIN_EMAILS. */
@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(
    private readonly links: LinkCheckService,
    private readonly events: EventsService,
    private readonly shares: ShareService,
  ) {}

  /** Relatório de links quebrados e sem confirmação (A.5). */
  @Get('links')
  linkReport(): Promise<LinkReportDto> {
    return this.links.report();
  }

  /** C4 — funil: primeira etapa, retorno na semana 2, publicação. */
  @Get('metrics')
  metrics(): Promise<ProductMetricsDto> {
    return this.events.metrics();
  }

  /** V14 — páginas públicas denunciadas por visitantes. */
  @Get('reported-shares')
  reportedShares(): Promise<ReportedShareDto[]> {
    return this.shares.reported();
  }

  /** V14 — tira do ar uma página denunciada. */
  @Post('reported-shares/:slug/unpublish')
  @HttpCode(HttpStatus.NO_CONTENT)
  unpublish(@Param('slug') slug: string): Promise<void> {
    return this.shares.unpublishBySlug(slug);
  }
}
