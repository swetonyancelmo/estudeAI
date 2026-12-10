// Entrada por momento: a pessoa diz na landing onde está, e o diagnóstico já
// abre com algumas respostas marcadas.
export const ENTRY_MOMENTS = ["zero", "some", "working"] as const;
export type EntryMoment = (typeof ENTRY_MOMENTS)[number];

/** `POST /events/entry-moment` (público, responde 204). */
export interface RecordEntryMomentRequestDto {
  moment: EntryMoment;
}
