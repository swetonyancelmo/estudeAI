import { ACHIEVEMENT_CODE_PATTERN } from '@estudeai/shared-types';
import {
  achievementsReached,
  cleanPublicName,
  newVerificationCode,
  normalizeCode,
} from './achievement-rules';
import { toPublicAchievement } from './achievement.service';

const roadmap = (done: Record<string, boolean>) => [
  {
    id: 'm1',
    title: 'Fundamentos',
    order: 0,
    topics: [
      { id: 't1', isCompleted: done.t1 ?? false },
      { id: 'p1', isCompleted: done.p1 ?? false, kind: 'project' as const },
    ],
  },
  {
    id: 'm2',
    title: 'APIs',
    order: 1,
    topics: [{ id: 't2', isCompleted: done.t2 ?? false }],
  },
];

describe('achievementsReached', () => {
  it('estação só fecha com todas as etapas, checkpoint incluído', () => {
    expect(achievementsReached('r', roadmap({ t1: true }), 't1')).toEqual([]);
    expect(
      achievementsReached('r', roadmap({ t1: true, p1: true }), 'p1'),
    ).toEqual([
      {
        kind: 'station',
        dedupeKey: 'r:station:m1',
        stationTitle: 'Fundamentos',
        stationNumber: 1,
        stationsTotal: 2,
        percent: 67,
      },
    ]);
  });

  it('última etapa da rota fecha a estação E a rota', () => {
    const reached = achievementsReached(
      'r',
      roadmap({ t1: true, p1: true, t2: true }),
      't2',
    );
    expect(reached.map((a) => [a.kind, a.dedupeKey, a.stationNumber])).toEqual([
      ['station', 'r:station:m2', 2],
      ['roadmap', 'r:roadmap', null],
    ]);
    expect(reached[1].percent).toBe(100);
  });

  it('desmarcar não gera conquista', () => {
    expect(achievementsReached('r', roadmap({ p1: true }), 't1')).toEqual([]);
  });
});

describe('código de verificação', () => {
  it('formato XXXXX-XXXXX sem caracteres ambíguos, e não se repete', () => {
    const codes = new Set(Array.from({ length: 500 }, newVerificationCode));
    expect(codes.size).toBe(500);
    for (const code of codes) expect(code).toMatch(ACHIEVEMENT_CODE_PATTERN);
  });

  it('normaliza o que foi digitado e recusa o resto', () => {
    expect(normalizeCode(' abcde-fghjk ')).toBe('ABCDE-FGHJK');
    expect(normalizeCode('ABCDE-FGHJ0')).toBeNull(); // 0 não existe no alfabeto
    expect(normalizeCode("' OR 1=1 --")).toBeNull();
  });
});

describe('dados pessoais', () => {
  it('nome vazio vira nulo (não mostrar)', () => {
    expect(cleanPublicName('   ')).toBeNull();
    expect(cleanPublicName('  Ana   Souza ')).toBe('Ana Souza');
  });

  it('a forma pública só tem os campos previstos, mesmo se a linha trouxer mais', () => {
    const row = {
      code: 'ABCDE-FGHJK',
      kind: 'station' as const,
      target_area: 'backend' as const,
      track_title: 'Trilha Backend',
      station_title: 'APIs',
      station_number: 2,
      stations_total: 9,
      percent: '22.0',
      minutes_studied: 130,
      completed_at: new Date('2026-12-09T12:00:00Z'),
      public_name: null,
      track_slug: 'backend',
      // Campos que NUNCA podem sair:
      email: 'ana@teste.dev',
      user_id: 'u1',
      roadmap_id: 'r1',
    };
    const dto = toPublicAchievement(row);
    expect(Object.keys(dto).sort()).toEqual(
      [
        'code',
        'completedAt',
        'holderName',
        'kind',
        'minutesStudied',
        'percent',
        'stationNumber',
        'stationTitle',
        'stationsTotal',
        'targetArea',
        'trackTitle',
        'trackLabel',
      ].sort(),
    );
    expect(JSON.stringify(dto)).not.toMatch(/ana@teste|u1|r1/);
    expect(dto.percent).toBe(22);
    expect(dto.trackLabel).toBe('Backend');
    // Roadmap apagado: sobra o nome da área.
    expect(toPublicAchievement({ ...row, track_slug: null }).trackLabel).toBe(
      'Backend',
    );
  });
});
