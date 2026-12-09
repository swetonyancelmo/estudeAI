import { Module } from '@nestjs/common';
import { LinksModule } from '../links/links.module';
import { AdminController } from './admin.controller';
import { AdminGuard } from './admin.guard';

@Module({
  imports: [LinksModule],
  controllers: [AdminController],
  providers: [AdminGuard],
})
export class AdminModule {}
