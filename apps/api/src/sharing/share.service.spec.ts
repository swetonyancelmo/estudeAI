/* eslint-disable @typescript-eslint/require-await -- dublês assíncronos de repositório/banco */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Roadmap } from '../roadmap/entities/roadmap.entity';
import type { Track } from '../tracks/entities/track.entity';
import type { LinkCheckService } from '../links/link-check.service';
import { ShareService } from './share.service';
import {
  SHARE_SLUG_PATTERN,
  newShareSlug,
  toPublicRoadmap,
} from './public-roadmap';

const OWNER = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';
const SLUG = 'frontend-AbCdEfGhIjKlMnOp';

function roadmapRow(overrides: Partial<Roadmap> = {}): Roadmap {
  return {
    id: 'r1',
    userId: OWNER,
    user: { email: 'dona@exemplo.com', passwordHash: 'hash' },
    targetArea: 'frontend',
    justification: 'Você disse que gosta de interfaces e tem 5h por semana.',
    status: 'active',
    trackSlug: 'frontend',
    answers: { goal: 'mercado' },
    createdAt: new Date('2026-12-01T00:00:00Z'),
    shareSlug: null,
    isPublic: false,
    shareProgress: true,
    publishedAt: null,
    modules: [
      {
        title: 'Fundamentos',
        description: 'Base da web',
        order: 0,
        topics: [
          {
            kind: 'topic',
            title: 'HTML',
            description: null,
            order: 0,
            isCompleted: true,
            estimatedHours: 3,
            note: 'minha anotação pessoal',
            resources: [
              {
                title: 'MDN HTML',
                url: 'https://developer.mozilla.org/x',
                type: 'article',
                source: 'docs',
                order: 0,
                status: 'completed',
                watchedSeconds: 0,
              },
              {
                title: 'Vídeo removido',
                url: 'https://www.youtube.com/watch?v=removido000',
                type: 'video',
                source: 'youtube',
                order: 0,
                status: 'not_started',
                watchedSeconds: 0,
              },
            ],
          },
          {
            kind: 'project',
            title: 'Página pessoal',
            description: 'Monte uma página',
            order: 1,
            isCompleted: false,
            estimatedHours: 5,
            note: null,
            resources: [],
          },
        ],
      },
    ],
    ...overrides,
  } as unknown as Roadmap;
}

function service(row: Roadmap | null) {
  const saved: Roadmap[] = [];
  const roadmaps = {
    findOne: jest.fn(async ({ where }: { where: Record<string, unknown> }) => {
      if (!row) return null;
      if (where.id && where.id !== row.id) return null;
      if (
        where.shareSlug &&
        (where.shareSlug !== row.shareSlug || row.isPublic !== where.isPublic)
      )
        return null;
      return row;
    }),
    save: jest.fn(async (value: Roadmap) => {
      saved.push({ ...value });
      return value;
    }),
    find: jest.fn(async () => (row && row.isPublic ? [row] : [])),
  } as unknown as Repository<Roadmap>;
  const tracks = {
    findOne: jest.fn(async () => ({ title: 'Desenvolvimento Frontend' })),
  } as unknown as Repository<Track>;
  const links = {
    brokenUrls: jest.fn(
      async () => new Set(['https://www.youtube.com/watch?v=removido000']),
    ),
  } as unknown as LinkCheckService;
  return { shares: new ShareService(roadmaps, tracks, links), saved };
}

describe('ShareService — controle do dono', () => {
  it('roadmap nasce privado e sem link', async () => {
    const { shares } = service(roadmapRow());
    await expect(shares.getSettings(OWNER, 'r1')).resolves.toEqual({
      isPublic: false,
      slug: null,
      showProgress: true,
      publishedAt: null,
    });
  });

  it('outra pessoa não lê nem muda o compartilhamento (403); id inexistente dá 404', async () => {
    const { shares } = service(roadmapRow());
    await expect(shares.getSettings(OTHER, 'r1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      shares.update(OTHER, 'r1', { isPublic: true }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      shares.getSettings(OWNER, 'nao-existe'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('publicar cria um slug não adivinhável; despublicar mantém o slug e fecha o acesso', async () => {
    const row = roadmapRow();
    const { shares } = service(row);
    const first = await shares.update(OWNER, 'r1', {
      isPublic: true,
      showProgress: false,
    });
    expect(first.published).toBe(true);
    expect(first.settings.slug).toMatch(SHARE_SLUG_PATTERN);
    expect(first.settings.showProgress).toBe(false);
    const slug = first.settings.slug;

    const off = await shares.update(OWNER, 'r1', { isPublic: false });
    expect(off.settings).toMatchObject({
      isPublic: false,
      slug,
      publishedAt: null,
    });
    await expect(shares.findPublic(slug!)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    const again = await shares.update(OWNER, 'r1', { isPublic: true });
    expect(again.settings.slug).toBe(slug);
  });
});

describe('ShareService — página pública', () => {
  it('roadmap privado (nunca publicado ou despublicado) dá 404, igual a inexistente', async () => {
    const { shares } = service(
      roadmapRow({ shareSlug: SLUG, isPublic: false, publishedAt: new Date() }),
    );
    await expect(shares.findPublic(SLUG)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      shares.findPublic('frontend-NaoExisteNaoExist'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('slug fora do formato nem chega ao banco', async () => {
    const { shares } = service(roadmapRow());
    for (const slug of [
      'r1',
      '../admin',
      "frontend-' OR 1=1 --",
      '11111111-1111-1111-1111-111111111111',
    ]) {
      await expect(shares.findPublic(slug)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    }
  });

  it('publicado: devolve a trilha sem nenhum dado pessoal nem id interno', async () => {
    const { shares } = service(
      roadmapRow({
        shareSlug: SLUG,
        isPublic: true,
        publishedAt: new Date('2026-12-09T10:00:00Z'),
      }),
    );
    const page = await shares.findPublic(SLUG);
    const json = JSON.stringify(page);
    for (const secret of [
      'dona@exemplo.com',
      'hash',
      OWNER,
      'r1"',
      'minha anotação',
      'Você disse',
      'mercado',
      'status',
      'watchedSeconds',
    ]) {
      expect(json).not.toContain(secret);
    }
    expect(page).toMatchObject({
      slug: SLUG,
      trackTitle: 'Desenvolvimento Frontend',
      trackLabel: 'Frontend',
      totalHours: 8,
      progress: { completedTopics: 1, totalTopics: 2, percent: 50 },
    });
    // Link confirmado como quebrado não aparece.
    expect(page.modules[0].topics[0].resources).toEqual([
      {
        title: 'MDN HTML',
        url: 'https://developer.mozilla.org/x',
        type: 'article',
        source: 'docs',
      },
    ]);
    expect(page.modules[0].topics[1]).toMatchObject({
      kind: 'project',
      description: 'Monte uma página',
    });
  });

  it('sem "mostrar progresso", não há % nem marca de concluído', async () => {
    const { shares } = service(
      roadmapRow({
        shareSlug: SLUG,
        isPublic: true,
        shareProgress: false,
        publishedAt: new Date(),
      }),
    );
    const page = await shares.findPublic(SLUG);
    expect(page.progress).toBeNull();
    expect(JSON.stringify(page)).not.toContain('isCompleted');
  });

  it('sitemap só lista publicados', async () => {
    expect(await service(roadmapRow()).shares.sitemap()).toEqual([]);
    const published = new Date('2026-12-09T10:00:00Z');
    expect(
      await service(
        roadmapRow({ shareSlug: SLUG, isPublic: true, publishedAt: published }),
      ).shares.sitemap(),
    ).toEqual([{ slug: SLUG, lastModified: published.toISOString() }]);
  });
});

describe('newShareSlug', () => {
  it('área + 16 caracteres base62, diferentes a cada chamada', () => {
    const slugs = new Set(
      Array.from({ length: 200 }, () => newShareSlug('devops')),
    );
    expect(slugs.size).toBe(200);
    for (const slug of slugs) expect(slug).toMatch(SHARE_SLUG_PATTERN);
  });

  it('toPublicRoadmap ignora campos extras da origem (sem vazamento por espalhamento)', () => {
    const dto = toPublicRoadmap(
      {
        shareSlug: SLUG,
        targetArea: 'frontend',
        shareProgress: true,
        publishedAt: new Date(),
        modules: [
          {
            title: 'M',
            description: 'D',
            order: 0,
            topics: [],
            userEmail: 'x@y.z',
          } as never,
        ],
      },
      'Trilha',
      'Frontend',
    );
    expect(JSON.stringify(dto)).not.toContain('x@y.z');
  });
});
