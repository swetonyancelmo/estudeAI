// Rotas internas (só administradores, ver ADMIN_EMAILS na API): relatório de
// links e painel de métricas. Nada daqui aparece para o usuário final.

export const LINK_STATUSES = ["ok", "broken", "unknown"] as const;
export type LinkStatusDto = (typeof LINK_STATUSES)[number];

export interface LinkReportItemDto {
  url: string;
  kind: "youtube" | "web";
  /** broken = confirmado (404/410, oEmbed negativo); unknown = revisar. */
  status: LinkStatusDto;
  httpStatus: number | null;
  reason: string | null;
  /** Checagens seguidas sem resposta conclusiva. */
  failures: number;
  /** ISO 8601. */
  checkedAt: string;
  /** Tópicos das trilhas que usam o link. */
  usedIn: { track: string; topic: string }[];
  /** Quantos tópicos de roadmaps de usuários têm uma cópia do link. */
  roadmapCopies: number;
}

export interface LinkReportDto {
  /** ISO 8601 da última checagem; nulo se nunca rodou. */
  lastCheckedAt: string | null;
  totals: { urls: number; ok: number; broken: number; unknown: number; unchecked: number };
  broken: LinkReportItemDto[];
  unknown: LinkReportItemDto[];
}
