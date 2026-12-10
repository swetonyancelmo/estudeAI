import { ValidationPipe } from '@nestjs/common';
import { ENTRY_MOMENTS } from '@estudeai/shared-types';
import { RecordEntryMomentDto } from './dto/record-entry-moment.dto';
import { EventsController } from './events.controller';
import type { EventsService } from './events.service';

describe('EventsController — escolha de momento na landing', () => {
  const track = jest.fn();
  const controller = new EventsController({
    track,
  } as unknown as EventsService);

  beforeEach(() => track.mockClear());

  it.each([
    ['zero', 'entry_zero'],
    ['some', 'entry_some'],
    ['working', 'entry_working'],
  ] as const)(
    'grava %s como %s, sem pessoa nem roadmap',
    async (moment, name) => {
      await controller.entryMoment({ moment });

      expect(track).toHaveBeenCalledTimes(1);
      expect(track).toHaveBeenCalledWith(name);
    },
  );

  // Mesma configuração do ValidationPipe global (main.ts).
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const validate = (body: unknown) =>
    pipe.transform(body, { type: 'body', metatype: RecordEntryMomentDto });

  it('aceita os três momentos', async () => {
    for (const moment of ENTRY_MOMENTS) {
      await expect(validate({ moment })).resolves.toEqual({ moment });
    }
  });

  it.each([
    [{}],
    [{ moment: 'outro' }],
    [{ moment: 'signup' }],
    [{ moment: 'zero', userId: 'abc' }],
  ])('recusa %j', async (body) => {
    await expect(validate(body)).rejects.toThrow();
  });
});
