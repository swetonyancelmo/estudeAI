import { IsBoolean, IsOptional } from 'class-validator';
import type { UpdateShareSettingsRequestDto } from '@estudeai/shared-types';

export class UpdateShareDto implements UpdateShareSettingsRequestDto {
  @IsBoolean()
  isPublic: boolean;

  @IsOptional()
  @IsBoolean()
  showProgress?: boolean;
}
