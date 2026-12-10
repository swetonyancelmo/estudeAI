import type { AdjustedRoadmapDto } from '@estudeai/shared-types';

/**
 * V14 — o texto do reajuste vem da IA guiada pelo pedido livre da pessoa, e
 * pode acabar numa página pública (/r/[slug]) no domínio do estudeAI. Com
 * injeção de prompt, alguém conseguiria publicar ali um link de golpe, um
 * telefone ou um texto enorme. O React já escapa o HTML (não é XSS); aqui se
 * corta o que transforma a página em vitrine de abuso.
 *
 * Domínios com TLD de "golpe comum" saem; `.js` e `.io` ficam de fora da lista
 * de propósito, porque nomes de tecnologia (Node.js, Socket.io) são conteúdo.
 */
const PATTERNS: RegExp[] = [
  /\b(?:https?|ftp):\/\/\S+/gi,
  /\bwww\.\S+/gi,
  /[\w.+-]+@[\w-]+\.[\w.-]+/g,
  /\b[\w-]+\.(?:com|net|org|br|xyz|app|me|site|online|link|ly|info|biz|shop|top|click|bet)(?:\.[a-z]{2})?\b(?:\/\S*)?/gi,
  // Telefone: 10+ dígitos com separadores comuns.
  /\+?\(?\d[\d\s().-]{8,}\d/g,
];

export const AI_TITLE_MAX = 120;
export const AI_DESCRIPTION_MAX = 600;
export const AI_SUMMARY_MAX = 800;

export function cleanAiText(text: string, max: number): string {
  let clean = text;
  for (const pattern of PATTERNS) clean = clean.replace(pattern, '');
  clean = clean.replace(/\s{2,}/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/**
 * Limpa títulos e descrições do reajuste. Tópico CONCLUÍDO fica intacto: o
 * validador de integridade exige que ele volte igual, e o texto dele não veio
 * deste reajuste.
 */
export function cleanAdjustedRoadmap(
  adjusted: AdjustedRoadmapDto,
): AdjustedRoadmapDto {
  return {
    ...adjusted,
    adjustmentSummary: cleanAiText(adjusted.adjustmentSummary, AI_SUMMARY_MAX),
    modules: adjusted.modules.map((module) => ({
      ...module,
      title: cleanAiText(module.title, AI_TITLE_MAX) || 'Módulo',
      description: cleanAiText(module.description, AI_DESCRIPTION_MAX),
      topics: module.topics.map((topic) =>
        topic.isCompleted
          ? topic
          : {
              ...topic,
              title: cleanAiText(topic.title, AI_TITLE_MAX) || 'Tópico',
            },
      ),
    })),
  };
}
