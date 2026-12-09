import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Roadmap } from '../roadmap/entities/roadmap.entity';
import { Track } from '../tracks/entities/track.entity';
import { LinksModule } from '../links/links.module';
import { PublicController, ShareController } from './share.controller';
import { ShareService } from './share.service';

/** C1 — roadmap público e compartilhável. */
@Module({
  imports: [TypeOrmModule.forFeature([Roadmap, Track]), LinksModule],
  controllers: [ShareController, PublicController],
  providers: [ShareService],
  exports: [ShareService],
})
export class SharingModule {}
