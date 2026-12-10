import { Module } from '@nestjs/common';
import { LinksModule } from '../links/links.module';
import { SharingModule } from '../sharing/sharing.module';
import { AdminController } from './admin.controller';
import { AdminGuard } from './admin.guard';

@Module({
  imports: [LinksModule, SharingModule],
  controllers: [AdminController],
  providers: [AdminGuard],
})
export class AdminModule {}
