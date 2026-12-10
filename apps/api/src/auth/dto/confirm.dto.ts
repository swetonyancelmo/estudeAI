import { IsString, MaxLength, MinLength } from 'class-validator';
import type {
  ConfirmEmailRequest,
  ConfirmSignupRequest,
} from '@estudeai/shared-types';
import { PASSWORD_MAX_LENGTH } from '@estudeai/shared-types';

export class ConfirmSignupDto implements ConfirmSignupRequest {
  @IsString()
  @MinLength(16)
  @MaxLength(128)
  token: string;

  @IsString()
  @MinLength(1, { message: 'Digite a senha do cadastro.' })
  @MaxLength(PASSWORD_MAX_LENGTH)
  password: string;
}

export class ConfirmEmailDto implements ConfirmEmailRequest {
  @IsString()
  @MinLength(16)
  @MaxLength(128)
  token: string;
}
