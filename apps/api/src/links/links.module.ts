import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LinkCheck } from './link-check.entity';
import { LinkCheckService } from './link-check.service';

/** Validação dos links de materiais (A.5). */
@Module({
  imports: [TypeOrmModule.forFeature([LinkCheck])],
  providers: [LinkCheckService],
  exports: [LinkCheckService],
})
export class LinksModule {}
