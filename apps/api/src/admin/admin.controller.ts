import { Controller, Get, UseGuards } from '@nestjs/common';
import type { LinkReportDto } from '@estudeai/shared-types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { LinkCheckService } from '../links/link-check.service';
import { AdminGuard } from './admin.guard';

/** Área interna: só e-mails de ADMIN_EMAILS. */
@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminController {
  constructor(private readonly links: LinkCheckService) {}

  /** Relatório de links quebrados e sem confirmação (A.5). */
  @Get('links')
  linkReport(): Promise<LinkReportDto> {
    return this.links.report();
  }
}
