import {
  Controller,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { LinkCheckService } from '../links/link-check.service';
import { CronSecretGuard } from './cron-secret.guard';

/**
 * Gatilhos das tarefas agendadas (.github/workflows/cron.yml). Respondem 202
 * na hora e trabalham em segundo plano: o agendador não precisa esperar, e a
 * própria tarefa se protege de rodadas sobrepostas (advisory lock).
 */
@Controller('cron')
@UseGuards(CronSecretGuard)
@SkipThrottle()
export class CronController {
  private readonly logger = new Logger(CronController.name);

  constructor(private readonly links: LinkCheckService) {}

  @Post('link-check')
  @HttpCode(HttpStatus.ACCEPTED)
  linkCheck(): { accepted: true } {
    void this.links.runAll().catch((error: unknown) => {
      this.logger.error(`Checagem de links falhou: ${String(error)}`);
    });
    return { accepted: true };
  }
}
