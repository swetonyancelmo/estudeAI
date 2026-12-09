/**
 * Varre os textos JÁ SALVOS no banco atrás de títulos corrompidos (mesma regra
 * de `looksGarbled`, usada na validação das trilhas):
 *
 *   pnpm --filter api content:scan            # só lista (não muda nada)
 *
 * Onde olha: títulos de recursos dos roadmaps (`topic_resources`), títulos de
 * tópicos dos roadmaps (`roadmap_topics`) e títulos de docs das trilhas no
 * banco (`track_topics.docs`). Usa o mesmo `.env` da API (DATABASE_URL ou
 * DB_*). Recursos de docs e vídeos curados são corrigidos sozinhos no próximo
 * boot depois que o JSON da trilha muda (o sync reescreve o título); o que
 * sobrar aqui veio da era do Gemini e precisa de revisão manual.
 */
import 'dotenv/config';
import dataSource from '../src/config/data-source';
import { looksGarbled } from '../src/tracks/track-content';

interface Row {
  where: string;
  id: string;
  title: string;
}

async function main() {
  await dataSource.initialize();
  try {
    const rows: Row[] = [
      ...(await dataSource.query<Row[]>(
        `SELECT 'topic_resources (' || source || ')' AS "where", id, title FROM topic_resources`,
      )),
      ...(await dataSource.query<Row[]>(
        `SELECT 'roadmap_topics' AS "where", id, title FROM roadmap_topics`,
      )),
      ...(await dataSource.query<Row[]>(
        `SELECT 'track_topics.docs (' || tt.slug || ')' AS "where", tt.id, d->>'title' AS title
         FROM track_topics tt CROSS JOIN LATERAL jsonb_array_elements(tt.docs) d`,
      )),
    ];
    const flagged = rows.filter((row) => looksGarbled(row.title ?? ''));
    console.log(`Registros verificados: ${rows.length}`);
    console.log(`Com título corrompido: ${flagged.length}`);
    for (const row of flagged) {
      console.log(`- ${row.where} ${row.id}: ${JSON.stringify(row.title)}`);
    }
    process.exitCode = flagged.length > 0 ? 1 : 0;
  } finally {
    await dataSource.destroy();
  }
}

void main();
