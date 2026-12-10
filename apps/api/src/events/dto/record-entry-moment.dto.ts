import { IsIn } from 'class-validator';
import {
  ENTRY_MOMENTS,
  type EntryMoment,
  type RecordEntryMomentRequestDto,
} from '@estudeai/shared-types';

export class RecordEntryMomentDto implements RecordEntryMomentRequestDto {
  @IsIn(ENTRY_MOMENTS)
  moment!: EntryMoment;
}
