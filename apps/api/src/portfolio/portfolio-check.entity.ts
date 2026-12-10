import { CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

/** Um item do checklist de portfólio que a pessoa marcou. Desmarcar apaga. */
@Entity('portfolio_checks')
export class PortfolioCheck {
  @PrimaryColumn({ type: 'uuid', name: 'user_id' })
  userId: string;

  @PrimaryColumn({ type: 'varchar', name: 'item_id', length: 40 })
  itemId: string;

  @CreateDateColumn({ name: 'checked_at', type: 'timestamptz' })
  checkedAt: Date;
}
