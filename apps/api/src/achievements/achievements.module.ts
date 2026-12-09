import { Module } from '@nestjs/common';
import { AchievementService } from './achievement.service';
import {
  MyAchievementsController,
  PublicAchievementsController,
} from './achievements.controller';

/** C3 — conquistas verificáveis. */
@Module({
  controllers: [MyAchievementsController, PublicAchievementsController],
  providers: [AchievementService],
  exports: [AchievementService],
})
export class AchievementsModule {}
