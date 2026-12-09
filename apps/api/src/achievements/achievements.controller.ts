import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import type { ProfileDto, PublicAchievementDto } from '@estudeai/shared-types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { AchievementService } from './achievement.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

/** Conquistas e nome público da própria conta. */
@Controller('me')
@UseGuards(JwtAuthGuard)
export class MyAchievementsController {
  constructor(private readonly achievements: AchievementService) {}

  @Get('achievements')
  list(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PublicAchievementDto[]> {
    return this.achievements.listMine(user.id);
  }

  @Get('profile')
  profile(@CurrentUser() user: AuthenticatedUser): Promise<ProfileDto> {
    return this.achievements.getProfile(user.id);
  }

  @Put('profile')
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<ProfileDto> {
    return this.achievements.updateProfile(user.id, dto);
  }
}

/** Verificação pública pelo código, sem login. */
@Controller('public/achievements')
export class PublicAchievementsController {
  constructor(private readonly achievements: AchievementService) {}

  @Get(':code')
  find(@Param('code') code: string): Promise<PublicAchievementDto> {
    if (code.length > 32) throw new NotFoundException();
    return this.achievements.findPublic(code);
  }
}
