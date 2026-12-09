import { Global, Module } from '@nestjs/common';
import { EventsService } from './events.service';

/** C4 — global: cadastro, roadmap, compartilhamento e admin registram eventos. */
@Global()
@Module({
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
