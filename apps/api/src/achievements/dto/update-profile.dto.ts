import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PUBLIC_NAME_MAX } from '@estudeai/shared-types';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(PUBLIC_NAME_MAX)
  publicName: string | null;
}
