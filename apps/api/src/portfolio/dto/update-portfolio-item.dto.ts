import { IsBoolean } from 'class-validator';
import type { UpdatePortfolioItemRequestDto } from '@estudeai/shared-types';

export class UpdatePortfolioItemDto implements UpdatePortfolioItemRequestDto {
  @IsBoolean()
  done!: boolean;
}
