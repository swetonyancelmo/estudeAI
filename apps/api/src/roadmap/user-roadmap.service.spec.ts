import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { RoadmapResponseDto } from '@estudeai/shared-types';
import { UserRoadmapService } from './user-roadmap.service';
import { Roadmap } from './entities/roadmap.entity';
import { Resource } from './entities/resource.entity';
import { Topic } from './entities/topic.entity';

const OWNER = 'user-owner';
const INTRUDER = 'user-intruder';

/** Molde vindo do cache/Gemini — sem ids, sem progresso (RoadmapResponseDto). */
function makeTemplatePayload(): RoadmapResponseDto {
  return {
    targetArea: 'frontend',
    justification: 'Você prefere interface e tem 15h por semana.',
    modules: [
      {
        title: 'Fundamentos',
        description: 'HTML, CSS e JS',
        order: 0,
        topics: [
          { title: 'HTML semântico', order: 0, estimatedHours: 4 },
          { title: 'CSS layout', order: 1 },
        ],
      },
    ],
  };
}

/** Roadmap já persistido, como o findOne com relations devolveria. */
function makePersistedRoadmap(overrides: Partial<Roadmap> = {}): Roadmap {
  return {
    id: 'roadmap-1',
    userId: OWNER,
    targetArea: 'frontend',
    justification: 'justificativa',
    status: 'active',
    createdAt: new Date('2026-01-01T12:00:00.000Z'),
    modules: [
      {
        id: 'module-1',
        roadmapId: 'roadmap-1',
        title: 'Fundamentos',
        description: 'HTML, CSS e JS',
        order: 0,
        topics: [
          {
            id: 'topic-1',
            moduleId: 'module-1',
            title: 'HTML semântico',
            isCompleted: true,
            order: 0,
            estimatedHours: 4,
          },
          {
            id: 'topic-2',
            moduleId: 'module-1',
            title: 'CSS layout',
            isCompleted: false,
            order: 1,
            estimatedHours: null,
          },
          {
            id: 'topic-3',
            moduleId: 'module-1',
            title: 'JS básico',
            isCompleted: false,
            order: 2,
            estimatedHours: null,
          },
        ],
      },
    ],
    ...overrides,
  } as Roadmap;
}

describe('UserRoadmapService (FR-03.2 / FR-03.3 — Etapa 6)', () => {
  let service: UserRoadmapService;
  let roadmaps: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    delete: jest.Mock;
    createQueryBuilder: jest.Mock;
    query: jest.Mock;
  };
  let topics: { save: jest.Mock; update: jest.Mock };
  let resources: { update: jest.Mock };

  beforeEach(async () => {
    roadmaps = {
      create: jest.fn((value: unknown) => value),
      save: jest.fn((value: Record<string, unknown>) =>
        Promise.resolve({ ...value, id: 'roadmap-1' }),
      ),
      findOne: jest.fn(),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
      createQueryBuilder: jest.fn(),
      query: jest.fn().mockResolvedValue([]),
    };
    topics = {
      save: jest.fn((value: unknown) => Promise.resolve(value)),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    resources = { update: jest.fn().mockResolvedValue({ affected: 1 }) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        UserRoadmapService,
        { provide: getRepositoryToken(Roadmap), useValue: roadmaps },
        { provide: getRepositoryToken(Topic), useValue: topics },
        { provide: getRepositoryToken(Resource), useValue: resources },
      ],
    }).compile();

    service = moduleRef.get(UserRoadmapService);
  });

  describe('createFrom — persistência vinculada ao usuário', () => {
    it('grava com o userId autenticado, status active e tópicos não concluídos', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      const detail = await service.createFrom(OWNER, makeTemplatePayload());

      const created = roadmaps.create.mock.calls[0][0] as Record<
        string,
        unknown
      >;
      expect(created.userId).toBe(OWNER);
      expect(created.status).toBe('active');
      expect(created.targetArea).toBe('frontend');

      const modules = created.modules as Array<Record<string, unknown>>;
      const savedTopics = modules.flatMap(
        (module) => module.topics as Array<Record<string, unknown>>,
      );
      expect(savedTopics).toHaveLength(2);
      expect(savedTopics.every((topic) => topic.isCompleted === false)).toBe(
        true,
      );
      // estimatedHours ausente no molde vira null (coluna nullable), não undefined.
      expect(savedTopics[1].estimatedHours).toBeNull();

      expect(roadmaps.save).toHaveBeenCalled();
      // Devolve o roadmap persistido, com ids reais — não o molde solto.
      expect(detail.id).toBe('roadmap-1');
      expect(detail.modules[0].topics[0].id).toBe('topic-1');
    });

    it('NÃO referencia nem muta o payload do template compartilhado', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());
      const payload = makeTemplatePayload();
      const snapshot = structuredClone(payload);

      await service.createFrom(OWNER, payload);

      // O payload pode ser o jsonb de um RoadmapTemplate compartilhado: sai intacto.
      expect(payload).toEqual(snapshot);

      // E a árvore gravada é cópia — nenhum objeto em comum com o molde, então
      // marcar progresso depois não tem como alcançar o cache.
      const created = roadmaps.create.mock.calls[0][0] as Record<
        string,
        unknown
      >;
      const modules = created.modules as Array<Record<string, unknown>>;
      expect(modules[0]).not.toBe(payload.modules[0]);
      expect((modules[0].topics as unknown[])[0]).not.toBe(
        payload.modules[0].topics[0],
      );
    });
  });

  describe('createFrom — rascunho vindo de trilha curada', () => {
    const answers = {
      goal: 'mercado',
      area: 'frontend',
      knownSkills: ['html-css'],
      weeklyTime: '5h',
      learningStyle: 'teorico',
    } as const;

    it('grava origem, respostas e o tópico de habilidade dominada já concluído', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await service.createFrom(OWNER, {
        targetArea: 'frontend',
        justification: 'justificativa',
        trackSlug: 'frontend',
        answers: { ...answers, knownSkills: [...answers.knownSkills] },
        modules: [
          {
            title: 'Fundamentos',
            description: 'HTML e CSS',
            order: 0,
            topics: [
              {
                title: 'HTML semântico',
                order: 0,
                estimatedHours: 4,
                isCompleted: true,
                trackTopicId: 'track-topic-1',
              },
              { title: 'CSS layout', order: 1, trackTopicId: 'track-topic-2' },
            ],
          },
        ],
      });

      const created = roadmaps.create.mock.calls[0][0] as {
        trackSlug: string;
        answers: unknown;
        modules: { topics: Record<string, unknown>[] }[];
      };
      expect(created.trackSlug).toBe('frontend');
      expect(created.answers).toEqual(answers);
      expect(
        created.modules[0].topics.map((topic) => [
          topic.isCompleted,
          topic.trackTopicId,
        ]),
      ).toEqual([
        [true, 'track-topic-1'],
        [false, 'track-topic-2'],
      ]);
    });

    it('rascunho sem origem (forma antiga) grava os campos novos como nulos', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await service.createFrom(OWNER, makeTemplatePayload());

      const created = roadmaps.create.mock.calls[0][0] as {
        trackSlug: unknown;
        answers: unknown;
        modules: { topics: Record<string, unknown>[] }[];
      };
      expect(created.trackSlug).toBeNull();
      expect(created.answers).toBeNull();
      expect(created.modules[0].topics[0].trackTopicId).toBeNull();
    });
  });

  describe('projetos e ritmo semanal', () => {
    it('grava o projeto com tipo e descrição; tópico comum fica como topic', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await service.createFrom(OWNER, {
        targetArea: 'frontend',
        justification: 'justificativa',
        modules: [
          {
            title: 'Fundamentos',
            description: 'HTML e CSS',
            order: 0,
            topics: [
              { title: 'HTML semântico', order: 0 },
              {
                kind: 'project',
                title: 'Página pessoal',
                description: 'Construa a sua página.',
                order: 1,
                estimatedHours: 8,
              },
            ],
          },
        ],
      });

      const created = roadmaps.create.mock.calls[0][0] as {
        modules: { topics: Record<string, unknown>[] }[];
      };
      expect(
        created.modules[0].topics.map((topic) => [
          topic.kind,
          topic.description,
        ]),
      ).toEqual([
        ['topic', null],
        ['project', 'Construa a sua página.'],
      ]);
    });

    it('o detalhe devolve tipo, descrição do projeto e as horas semanais', async () => {
      const roadmap = makePersistedRoadmap({
        answers: { weeklyTime: '15h' } as never,
      });
      Object.assign(roadmap.modules[0].topics[2], {
        kind: 'project',
        description: 'Construa a sua página.',
      });
      roadmaps.findOne.mockResolvedValue(roadmap);

      const detail = await service.findDetail(OWNER, 'roadmap-1');

      expect(detail.weeklyHours).toBe(15);
      const [first, , project] = detail.modules[0].topics;
      expect(first.kind).toBe('topic');
      expect(first).not.toHaveProperty('description');
      expect(project).toMatchObject({
        kind: 'project',
        description: 'Construa a sua página.',
      });
    });

    it('roadmap anterior às trilhas não tem ritmo conhecido', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      const detail = await service.findDetail(OWNER, 'roadmap-1');

      expect(detail.weeklyHours).toBeNull();
    });
  });

  describe('ordem dos recursos pelo estilo de aprendizado', () => {
    function withResources(learningStyle: string | null): Roadmap {
      const roadmap = makePersistedRoadmap({
        answers: learningStyle ? ({ learningStyle } as never) : null,
      });
      roadmap.modules[0].topics[0].resources = [
        {
          id: 'r-1',
          title: 'Aula',
          url: 'https://youtu.be/a',
          type: 'video',
          source: 'youtube',
          thumbnailUrl: null,
        },
        {
          id: 'r-2',
          title: 'Artigo',
          url: 'https://mdn.dev/a',
          type: 'article',
          source: 'web',
          thumbnailUrl: null,
        },
      ] as never;
      return roadmap;
    }

    it.each([
      ['teorico', ['web', 'youtube']],
      ['audiovisual', ['youtube', 'web']],
      [null, ['youtube', 'web']],
    ])('%s → %j', async (learningStyle, expected) => {
      roadmaps.findOne.mockResolvedValue(withResources(learningStyle));

      const detail = await service.findDetail(OWNER, 'roadmap-1');

      expect(
        detail.modules[0].topics[0].resources.map((item) => item.source),
      ).toEqual(expected);
    });
  });

  describe('ownership — roadmap de outro usuário', () => {
    it('findDetail devolve 403 (Forbidden)', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await expect(service.findDetail(INTRUDER, 'roadmap-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('toggleTopic devolve 403 e não grava nada', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await expect(
        service.toggleTopic(INTRUDER, 'roadmap-1', 'topic-1'),
      ).rejects.toThrow(ForbiddenException);
      expect(topics.save).not.toHaveBeenCalled();
    });

    it('roadmap inexistente devolve 404 (não 403 — nada a proteger)', async () => {
      roadmaps.findOne.mockResolvedValue(null);

      await expect(service.findDetail(OWNER, 'roadmap-x')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('remove devolve 403 e não apaga nada', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await expect(service.remove(INTRUDER, 'roadmap-1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(roadmaps.delete).not.toHaveBeenCalled();
    });

    it('topicId que não pertence ao roadmap devolve 404', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await expect(
        service.toggleTopic(OWNER, 'roadmap-1', 'topic-de-outro-roadmap'),
      ).rejects.toThrow(NotFoundException);
      expect(topics.save).not.toHaveBeenCalled();
    });
  });

  describe('toggleTopic e progresso (FR-03.3)', () => {
    it('C3: concluir pede a conquista e devolve o código; desmarcar não pede', async () => {
      const recordCompletion = jest
        .fn()
        .mockResolvedValue({ code: 'ABCDE-FGHJK', kind: 'station' });
      const withAchievements = new UserRoadmapService(
        roadmaps as never,
        topics as never,
        resources as never,
        undefined,
        { recordCompletion } as never,
      );
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());
      const done = await withAchievements.toggleTopic(
        OWNER,
        'roadmap-1',
        'topic-2',
      );
      expect(done.achievement).toEqual({
        code: 'ABCDE-FGHJK',
        kind: 'station',
      });
      expect(recordCompletion).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'roadmap-1', userId: OWNER }),
        'topic-2',
      );

      recordCompletion.mockClear();
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());
      const undone = await withAchievements.toggleTopic(
        OWNER,
        'roadmap-1',
        'topic-1',
      );
      expect(undone.isCompleted).toBe(false);
      expect(undone.achievement).toBeNull();
      expect(recordCompletion).not.toHaveBeenCalled();
    });

    it('inverte o tópico do dono e devolve o progresso recalculado', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      // topic-2 estava false → vira true. 2 de 3 concluídos = 67%.
      const result = await service.toggleTopic(OWNER, 'roadmap-1', 'topic-2');

      expect(result).toEqual({
        topicId: 'topic-2',
        isCompleted: true,
        progress: { completedTopics: 2, totalTopics: 3, percent: 67 },
        achievement: null,
      });
      expect(topics.save).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'topic-2', isCompleted: true }),
      );
    });

    it('desmarca um tópico já concluído', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      const result = await service.toggleTopic(OWNER, 'roadmap-1', 'topic-1');

      expect(result.isCompleted).toBe(false);
      expect(result.progress).toEqual({
        completedTopics: 0,
        totalTopics: 3,
        percent: 0,
      });
    });

    it('findDetail arredonda o percentual (1 de 3 = 33%)', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      const detail = await service.findDetail(OWNER, 'roadmap-1');

      expect(detail.progress).toEqual({
        completedTopics: 1,
        totalTopics: 3,
        percent: 33,
      });
      expect(detail.createdAt).toBe('2026-01-01T12:00:00.000Z');
    });

    it('roadmap sem tópicos é 0%, não NaN', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap({ modules: [] }));

      const detail = await service.findDetail(OWNER, 'roadmap-1');

      expect(detail.progress).toEqual({
        completedTopics: 0,
        totalTopics: 0,
        percent: 0,
      });
    });
  });

  describe('sala de estudo — andamento por recurso', () => {
    /** topic-2 com um vídeo já assistido até 120s. */
    function roadmapWithVideo(status: Resource['status']) {
      const roadmap = makePersistedRoadmap();
      roadmap.modules[0].topics[1].resources = [
        {
          id: 'resource-1',
          topicId: 'topic-2',
          title: 'Flexbox em 20 minutos',
          url: 'https://www.youtube.com/watch?v=abc123',
          type: 'video',
          source: 'youtube',
          thumbnailUrl: null,
          status,
          watchedSeconds: 120,
        } as Resource,
      ];
      return roadmap;
    }

    it('avança o status e guarda o maior ponto assistido', async () => {
      roadmaps.findOne.mockResolvedValue(roadmapWithVideo('not_started'));

      const result = await service.updateResourceProgress(
        OWNER,
        'roadmap-1',
        'topic-2',
        'resource-1',
        { status: 'in_progress', watchedSeconds: 300 },
      );

      expect(result).toEqual({
        resourceId: 'resource-1',
        status: 'in_progress',
        watchedSeconds: 300,
      });
      expect(resources.update).toHaveBeenCalledWith(
        { id: 'resource-1' },
        { status: 'in_progress', watchedSeconds: 300 },
      );
    });

    it('nunca volta: concluído continua concluído e o tempo não diminui', async () => {
      roadmaps.findOne.mockResolvedValue(roadmapWithVideo('completed'));

      const result = await service.updateResourceProgress(
        OWNER,
        'roadmap-1',
        'topic-2',
        'resource-1',
        { status: 'in_progress', watchedSeconds: 30 },
      );

      expect(result.status).toBe('completed');
      expect(result.watchedSeconds).toBe(120);
      expect(resources.update).not.toHaveBeenCalled();
    });

    it('recurso de outro tópico dá 404', async () => {
      roadmaps.findOne.mockResolvedValue(roadmapWithVideo('not_started'));

      await expect(
        service.updateResourceProgress(
          OWNER,
          'roadmap-1',
          'topic-1',
          'resource-1',
          { status: 'completed' },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('roadmap de outra pessoa dá 403', async () => {
      roadmaps.findOne.mockResolvedValue(roadmapWithVideo('not_started'));

      await expect(
        service.updateResourceProgress(
          INTRUDER,
          'roadmap-1',
          'topic-2',
          'resource-1',
          { status: 'completed' },
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(resources.update).not.toHaveBeenCalled();
    });

    it('o detalhe expõe status e tempo assistido de cada recurso', async () => {
      roadmaps.findOne.mockResolvedValue(roadmapWithVideo('in_progress'));

      const detail = await service.findDetail(OWNER, 'roadmap-1');

      expect(detail.modules[0].topics[1].resources[0]).toMatchObject({
        id: 'resource-1',
        status: 'in_progress',
        watchedSeconds: 120,
      });
    });
  });

  describe('documentação oficial na ordem de leitura (Fase 2)', () => {
    it('o detalhe respeita a ordem curada, não a alfabética', async () => {
      const roadmap = makePersistedRoadmap();
      const doc = (title: string, order: number) =>
        ({
          id: `doc-${order}`,
          topicId: 'topic-2',
          title,
          url: `https://zod.dev/${order}`,
          type: 'article',
          source: 'docs',
          thumbnailUrl: null,
          status: 'not_started',
          watchedSeconds: 0,
          order,
        }) as Resource;
      roadmap.modules[0].topics[1].resources = [
        doc('Zod: personalizando mensagens de erro', 2),
        doc('Zod: uso básico', 0),
        doc('Zod: referência dos schemas', 1),
      ];
      roadmaps.findOne.mockResolvedValue(roadmap);

      const detail = await service.findDetail(OWNER, 'roadmap-1');

      expect(
        detail.modules[0].topics[1].resources.map((item) => item.title),
      ).toEqual([
        'Zod: uso básico',
        'Zod: referência dos schemas',
        'Zod: personalizando mensagens de erro',
      ]);
    });

    it('createFrom grava a posição de cada recurso', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());
      await service.createFrom(OWNER, {
        targetArea: 'backend',
        justification: 'x',
        modules: [
          {
            title: 'M',
            description: 'd',
            order: 0,
            topics: [
              {
                title: 'Zod',
                order: 0,
                resources: [
                  {
                    title: 'B',
                    url: 'https://zod.dev/b',
                    type: 'article',
                    source: 'docs',
                  },
                  {
                    title: 'A',
                    url: 'https://zod.dev/a',
                    type: 'article',
                    source: 'docs',
                  },
                ],
              },
            ],
          },
        ],
      });

      const created = roadmaps.create.mock.calls[0][0] as {
        modules: {
          topics: { resources: { title: string; order: number }[] }[];
        }[];
      };
      expect(created.modules[0].topics[0].resources).toEqual([
        expect.objectContaining({ title: 'B', order: 0 }),
        expect.objectContaining({ title: 'A', order: 1 }),
      ]);
    });
  });

  describe('sala de estudo — anotação do tópico', () => {
    it('tópico sem anotação devolve texto vazio e updatedAt nulo', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      const note = await service.getNote(OWNER, 'roadmap-1', 'topic-1');

      expect(note).toEqual({
        topicId: 'topic-1',
        content: '',
        updatedAt: null,
      });
    });

    it('salva o texto inteiro com a data da edição', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      const note = await service.updateNote(
        OWNER,
        'roadmap-1',
        'topic-1',
        'display: flex alinha no eixo principal',
      );

      expect(note.content).toBe('display: flex alinha no eixo principal');
      expect(note.updatedAt).not.toBeNull();
      expect(topics.update).toHaveBeenCalledWith(
        { id: 'topic-1' },
        expect.objectContaining({
          note: 'display: flex alinha no eixo principal',
        }),
      );
    });

    it('não escreve na anotação de roadmap alheio', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await expect(
        service.updateNote(INTRUDER, 'roadmap-1', 'topic-1', 'x'),
      ).rejects.toThrow(ForbiddenException);
      expect(topics.update).not.toHaveBeenCalled();
    });

    it('tópico que não é deste roadmap dá 404', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await expect(
        service.getNote(OWNER, 'roadmap-1', 'topic-x'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('apaga só a linha do roadmap — módulos e tópicos vão pelo cascade', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await service.remove(OWNER, 'roadmap-1');

      expect(roadmaps.delete).toHaveBeenCalledWith({ id: 'roadmap-1' });
      // Nada de apagar tópico a tópico na aplicação: a regra é do banco.
      expect(topics.save).not.toHaveBeenCalled();
    });

    it('roadmap inexistente devolve 404 (não 204 silencioso)', async () => {
      roadmaps.findOne.mockResolvedValue(null);

      await expect(service.remove(OWNER, 'roadmap-x')).rejects.toThrow(
        NotFoundException,
      );
      expect(roadmaps.delete).not.toHaveBeenCalled();
    });
  });

  describe('listForUser', () => {
    it('filtra pelo usuário autenticado e converte os COUNT crus em progresso', async () => {
      const qb = {
        leftJoin: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([
          {
            id: 'roadmap-1',
            targetArea: 'frontend',
            trackSlug: 'frontend',
            status: 'active',
            createdAt: new Date('2026-01-01T12:00:00.000Z'),
            // O driver do pg devolve COUNT (bigint) como string.
            totalTopics: '8',
            completedTopics: '2',
          },
        ]),
      };
      roadmaps.createQueryBuilder.mockReturnValue(qb);
      roadmaps.query.mockResolvedValue([
        {
          roadmapId: 'roadmap-1',
          id: 'topic-3',
          title: 'JS básico',
          moduleTitle: 'Fundamentos',
        },
      ]);

      const list = await service.listForUser(OWNER);

      expect(qb.where).toHaveBeenCalledWith('r.userId = :userId', {
        userId: OWNER,
      });
      expect(list).toEqual([
        {
          id: 'roadmap-1',
          targetArea: 'frontend',
          trackLabel: 'Frontend',
          status: 'active',
          createdAt: '2026-01-01T12:00:00.000Z',
          progress: { completedTopics: 2, totalTopics: 8, percent: 25 },
          nextTopic: {
            id: 'topic-3',
            title: 'JS básico',
            moduleTitle: 'Fundamentos',
          },
        },
      ]);
      expect(roadmaps.query).toHaveBeenCalledWith(
        expect.stringContaining('DISTINCT ON (m."roadmap_id")'),
        [['roadmap-1']],
      );
    });

    it('roadmap completo não tem próximo tópico; lista vazia não consulta', async () => {
      const qb = {
        leftJoin: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([]),
      };
      roadmaps.createQueryBuilder.mockReturnValue(qb);

      expect(await service.listForUser(OWNER)).toEqual([]);
      expect(roadmaps.query).not.toHaveBeenCalled();
    });
  });

  describe('completed_at (Fase 5)', () => {
    type Saved = { id: string; completedAt: Date | null };
    const lastSaved = () => topics.save.mock.calls.at(-1) as [Saved];

    it('concluir grava a data; desmarcar apaga', async () => {
      roadmaps.findOne.mockResolvedValue(makePersistedRoadmap());

      await service.toggleTopic(OWNER, 'roadmap-1', 'topic-2');
      const [completed] = lastSaved();
      expect(completed.id).toBe('topic-2');
      expect(completed.completedAt).toBeInstanceOf(Date);

      await service.toggleTopic(OWNER, 'roadmap-1', 'topic-1');
      const [reopened] = lastSaved();
      expect(reopened.id).toBe('topic-1');
      expect(reopened.completedAt).toBeNull();
    });
  });
});
