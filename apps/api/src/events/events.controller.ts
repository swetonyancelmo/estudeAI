import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { RecordEntryMomentDto } from './dto/record-entry-moment.dto';
import { EventsService } from './events.service';

/** Eventos que o navegador de um VISITANTE pode registrar (sem login). */
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  /**
   * Qual opção de momento foi escolhida na landing. Grava só o nome e a hora:
   * nada de IP, navegador ou identificador de visitante.
   */
  @Post('entry-moment')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async entryMoment(@Body() dto: RecordEntryMomentDto): Promise<void> {
    await this.events.track(`entry_${dto.moment}`);
  }
}
