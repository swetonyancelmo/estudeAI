// C2 — lembretes por e-mail. Tudo nasce DESLIGADO: a pessoa ativa na conta.

/**
 * Canais de lembrete. Só "email" funciona hoje; "whatsapp" fica reservado
 * (exige conta Business aprovada e é pago por conversa): a API recusa.
 */
export const NOTIFICATION_CHANNELS = ["email", "whatsapp"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];
export const AVAILABLE_CHANNELS: readonly NotificationChannel[] = ["email"];

/** Dias sem estudar antes do lembrete. */
export const INACTIVITY_DAY_OPTIONS = [2, 3, 5, 7] as const;
export type InactivityDays = (typeof INACTIVITY_DAY_OPTIONS)[number];

export interface NotificationSettingsDto {
  channel: NotificationChannel;
  /** Lembrete depois de `inactivityDays` dias sem estudar. */
  inactivityEnabled: boolean;
  inactivityDays: InactivityDays;
  /** Resumo curto toda segunda-feira, da semana que passou. */
  weeklySummaryEnabled: boolean;
  /** Hora local (0–23) em que os e-mails saem. */
  sendHour: number;
  /** Fuso IANA de quem recebe (ex.: America/Sao_Paulo). */
  timezone: string;
}

export type UpdateNotificationSettingsRequestDto = NotificationSettingsDto;

/** POST /public/unsubscribe — vindo do link do e-mail, sem login. */
export interface UnsubscribeRequestDto {
  token: string;
}

export interface UnsubscribeResultDto {
  ok: true;
}
