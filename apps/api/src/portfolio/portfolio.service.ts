import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  PORTFOLIO_ITEM_IDS,
  type PortfolioChecklistDto,
  type PortfolioItemId,
} from '@estudeai/shared-types';
import { PortfolioCheck } from './portfolio-check.entity';

const isItem = (value: string): value is PortfolioItemId =>
  (PORTFOLIO_ITEM_IDS as readonly string[]).includes(value);

/** Progresso de cada pessoa no checklist de portfólio. */
@Injectable()
export class PortfolioService {
  constructor(
    @InjectRepository(PortfolioCheck)
    private readonly checks: Repository<PortfolioCheck>,
  ) {}

  /** Na ordem da lista; item aposentado que sobrou no banco é ignorado. */
  async get(userId: string): Promise<PortfolioChecklistDto> {
    const rows = await this.checks.findBy({ userId });
    const marked = new Set(rows.map((row) => row.itemId));
    return { completed: PORTFOLIO_ITEM_IDS.filter((id) => marked.has(id)) };
  }

  async set(
    userId: string,
    itemId: string,
    done: boolean,
  ): Promise<PortfolioChecklistDto> {
    if (!isItem(itemId)) throw new NotFoundException('Item não encontrado.');
    if (done) {
      // Atômico: dois cliques seguidos não brigam pela chave primária.
      await this.checks.upsert({ userId, itemId }, ['userId', 'itemId']);
    } else {
      await this.checks.delete({ userId, itemId });
    }
    return this.get(userId);
  }
}
