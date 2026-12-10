import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PortfolioCheck } from './portfolio-check.entity';
import { PortfolioController } from './portfolio.controller';
import { PortfolioService } from './portfolio.service';

@Module({
  imports: [TypeOrmModule.forFeature([PortfolioCheck])],
  controllers: [PortfolioController],
  providers: [PortfolioService],
})
export class PortfolioModule {}
