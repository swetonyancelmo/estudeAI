import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import type { PortfolioChecklistDto } from '@estudeai/shared-types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { UpdatePortfolioItemDto } from './dto/update-portfolio-item.dto';
import { PortfolioService } from './portfolio.service';

/** Checklist de portfólio: sempre o da pessoa autenticada. */
@Controller('portfolio/checklist')
@UseGuards(JwtAuthGuard)
export class PortfolioController {
  constructor(private readonly portfolio: PortfolioService) {}

  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<PortfolioChecklistDto> {
    return this.portfolio.get(user.id);
  }

  @Put(':itemId')
  set(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId') itemId: string,
    @Body() dto: UpdatePortfolioItemDto,
  ): Promise<PortfolioChecklistDto> {
    return this.portfolio.set(user.id, itemId, dto.done);
  }
}
