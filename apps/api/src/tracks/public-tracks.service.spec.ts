import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { TRACK_CATALOG } from '@estudeai/shared-types';
import type { Track } from './entities/track.entity';
import {
  PublicTracksService,
  projectTrackCandidates,
} from './public-tracks.service';

/** Entidade como viria do banco, COM tudo que não pode sair na resposta. */
function trackRow(slug: string) {
  const topic = (order: number, estimatedHours: number, required: boolean) => ({
    id: `topic-${order}`,
    slug: `t${order}`,
    title: `Tópico ${order}`,
    level: 'iniciante',
    required,
    estimatedHours,
    order,
    searchQuery: 'busca interna',
    docs: [{ title: 'doc', url: 'https://developer.mozilla.org/x' }],
    videos: [],
    quiz: [{ question: 'q', answerIndex: 2, explanation: 'GABARITO' }],
    challenges: [{ title: 'd', solution: { '/a.js': 'SOLUCAO' } }],
  });
  const module = (order: number) => ({
    id: `module-${order}`,
    slug: `m${order}`,
    title: `Módulo ${order}`,
    description: `Descrição ${order}`,
    order,
    projectTitle: `Projeto ${order}`,
    projectDescription: 'Construa.',
    projectHours: 8,
    projectGuide:
      order === 0
        ? { deliverables: ['Repo'], steps: ['Passo'], doneWhen: ['Abre'] }
        : null,
    // Fora de ordem de propósito: quem ordena é o serviço.
    topics: [topic(1, 3, false), topic(0, 2, true)],
  });
  return {
    id: 'id',
    slug,
    title: `Trilha ${slug}`,
    description: 'Sobre.',
    contentHash: 'hash-interno',
    modules: [module(1), module(0)],
  };
}

function serviceWith(rows: unknown[]) {
  const repository = {
    find: jest.fn().mockResolvedValue(rows),
    findOne: jest.fn(({ where }: { where: { slug: string } }) =>
      Promise.resolve(
        (rows as { slug: string }[]).find((r) => r.slug === where.slug) ?? null,
      ),
    ),
  };
  return {
    service: new PublicTracksService(
      repository as unknown as Repository<Track>,
    ),
    repository,
  };
}

describe('PublicTracksService', () => {
  it('lista as trilhas na ordem do produto, com totais', async () => {
    const { service } = serviceWith([trackRow('devops'), trackRow('frontend')]);

    const list = await service.list();

    expect(list.map((t) => t.slug)).toEqual(['frontend', 'devops']);
    expect(list[0]).toEqual({
      slug: 'frontend',
      area: 'frontend',
      title: 'Trilha frontend',
      description: 'Sobre.',
      moduleCount: 2,
      topicCount: 4,
      projectCount: 2,
      // 2 módulos x (2h + 3h de tópicos + 8h de projeto)
      totalHours: 26,
    });
  });

  it('devolve módulos e tópicos em ordem, com o projeto de cada um', async () => {
    const { service } = serviceWith([trackRow('frontend')]);

    const track = await service.findBySlug('frontend');

    expect(track.modules.map((m) => m.slug)).toEqual(['m0', 'm1']);
    expect(track.modules[0].topics).toEqual([
      {
        title: 'Tópico 0',
        level: 'iniciante',
        required: true,
        estimatedHours: 2,
      },
      {
        title: 'Tópico 1',
        level: 'iniciante',
        required: false,
        estimatedHours: 3,
      },
    ]);
    expect(track.modules[0].project).toEqual({
      title: 'Projeto 0',
      description: 'Construa.',
      estimatedHours: 8,
    });
  });

  it('nunca expõe gabarito, solução nem campos internos', async () => {
    const { service } = serviceWith([trackRow('frontend')]);

    const body = JSON.stringify([
      await service.list(),
      await service.findBySlug('frontend'),
    ]);

    expect(body).not.toMatch(
      /GABARITO|SOLUCAO|answerIndex|solution|challenges|quiz|searchQuery|busca interna|hash-interno/,
    );
  });

  it('404 para slug desconhecido, sem consultar o banco', async () => {
    const { service, repository } = serviceWith([trackRow('frontend')]);

    await expect(service.findBySlug('cobol')).rejects.toThrow(
      NotFoundException,
    );
    expect(repository.findOne).not.toHaveBeenCalled();
  });

  it('404 quando a trilha ainda não foi sincronizada', async () => {
    const { service } = serviceWith([]);

    await expect(service.findBySlug('backend')).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe('PublicTracksService — projetos', () => {
  it('lista os projetos de todas as trilhas, em ordem', async () => {
    const { service } = serviceWith([
      trackRow('backend'),
      trackRow('frontend'),
    ]);

    const projects = await service.listProjects();

    expect(projects.map((p) => p.slug)).toEqual([
      'frontend-m0',
      'frontend-m1',
      'backend-m0',
      'backend-m1',
    ]);
    expect(projects[1]).toEqual({
      slug: 'frontend-m1',
      trackSlug: 'frontend',
      area: 'frontend',
      moduleSlug: 'm1',
      moduleTitle: 'Módulo 1',
      stationNumber: 2,
      title: 'Projeto 1',
      description: 'Construa.',
      estimatedHours: 8,
    });
  });

  it('devolve o roteiro do projeto, ou nulo quando não foi escrito', async () => {
    const { service } = serviceWith([trackRow('frontend')]);

    await expect(service.findProject('frontend-m0')).resolves.toMatchObject({
      title: 'Projeto 0',
      guide: { deliverables: ['Repo'], steps: ['Passo'], doneWhen: ['Abre'] },
    });
    await expect(service.findProject('frontend-m1')).resolves.toMatchObject({
      guide: null,
    });
  });

  it('acha a trilha do projeto mesmo quando o slug dela tem hífen', () => {
    const java = {
      slug: 'backend-java',
      area: 'backend',
      technology: 'java',
      label: 'Backend com Java',
      hint: null,
      published: true,
      skills: ['java'],
    } as const;
    const others = TRACK_CATALOG.filter((track) => track.slug !== java.slug);

    expect(
      projectTrackCandidates('backend-java-apis', [...others, java]),
    ).toEqual(['backend-java', 'backend']);
    expect(
      projectTrackCandidates('backend-java-apis', [
        ...others,
        { ...java, published: false },
      ]),
    ).toEqual(['backend']);
  });

  it.each(['frontend', 'frontend-nada', 'cobol-m0', ''])(
    '404 para o projeto "%s"',
    async (slug) => {
      const { service } = serviceWith([trackRow('frontend')]);

      await expect(service.findProject(slug)).rejects.toThrow(
        NotFoundException,
      );
    },
  );
});
