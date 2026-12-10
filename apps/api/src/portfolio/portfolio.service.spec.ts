import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { PortfolioCheck } from './portfolio-check.entity';
import { PortfolioService } from './portfolio.service';

/** Repositório em memória com a mesma chave composta da tabela. */
function makeService() {
  const rows = new Map<string, { userId: string; itemId: string }>();
  const key = (r: { userId: string; itemId: string }) =>
    `${r.userId}:${r.itemId}`;
  const repository = {
    findBy: jest.fn(({ userId }: { userId: string }) =>
      Promise.resolve([...rows.values()].filter((r) => r.userId === userId)),
    ),
    upsert: jest.fn((row: { userId: string; itemId: string }) => {
      rows.set(key(row), row);
      return Promise.resolve();
    }),
    delete: jest.fn((row: { userId: string; itemId: string }) => {
      rows.delete(key(row));
      return Promise.resolve();
    }),
  };
  return {
    service: new PortfolioService(
      repository as unknown as Repository<PortfolioCheck>,
    ),
    repository,
    rows,
  };
}

describe('PortfolioService', () => {
  it('começa vazio', async () => {
    const { service } = makeService();

    await expect(service.get('ana')).resolves.toEqual({ completed: [] });
  });

  it('marca e desmarca, devolvendo a lista atualizada', async () => {
    const { service } = makeService();

    await service.set('ana', 'deploy', true);
    await expect(service.set('ana', 'readme', true)).resolves.toEqual({
      completed: ['readme', 'deploy'],
    });
    await expect(service.set('ana', 'deploy', false)).resolves.toEqual({
      completed: ['readme'],
    });
  });

  it('marcar duas vezes não duplica', async () => {
    const { service, rows } = makeService();

    await service.set('ana', 'readme', true);
    await service.set('ana', 'readme', true);

    expect(rows.size).toBe(1);
  });

  it('o progresso é de cada pessoa', async () => {
    const { service } = makeService();

    await service.set('ana', 'readme', true);

    await expect(service.get('bia')).resolves.toEqual({ completed: [] });
  });

  it('recusa item que não existe, sem gravar', async () => {
    const { service, repository } = makeService();

    await expect(service.set('ana', 'inventado', true)).rejects.toThrow(
      NotFoundException,
    );
    expect(repository.upsert).not.toHaveBeenCalled();
  });

  it('ignora linhas de itens que saíram da lista', async () => {
    const { service, rows } = makeService();
    rows.set('ana:antigo', { userId: 'ana', itemId: 'antigo' });

    await expect(service.get('ana')).resolves.toEqual({ completed: [] });
  });
});
