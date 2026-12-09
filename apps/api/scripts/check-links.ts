/**
 * Checagem manual dos links de materiais (A.5), a mesma da tarefa agendada:
 *
 *   pnpm --filter api links:check                  # testa tudo e grava o relatório
 *   pnpm --filter api links:check --report-only    # só gera o relatório
 *
 * O relatório vai para `link-report.md` (ou o caminho em --out <arquivo>).
 */
import 'dotenv/config';
import { writeFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { LinkReportDto } from '@estudeai/shared-types';
import { buildTypeOrmConfig } from '../src/config/typeorm.config';
import { LinksModule } from '../src/links/links.module';
import { LinkCheckService } from '../src/links/link-check.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...buildTypeOrmConfig(config),
        migrationsRun: false,
      }),
    }),
    LinksModule,
  ],
})
class LinkCliModule {}

export function renderReport(report: LinkReportDto): string {
  const lines = [
    '# Relatório de links — estudeAI',
    '',
    `Última checagem: ${report.lastCheckedAt ?? 'nunca'}`,
    '',
    `| URLs | ok | quebrados | sem confirmação | não checados |`,
    `| ---: | ---: | ---: | ---: | ---: |`,
    `| ${report.totals.urls} | ${report.totals.ok} | ${report.totals.broken} | ${report.totals.unknown} | ${report.totals.unchecked} |`,
    '',
    '## Por trilha (interno)',
    '',
    '| Trilha | links | ok | quebrados | sem confirmação | não checados | revisar |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...report.byTrack.map(
      (t) =>
        `| ${t.title} | ${t.total} | ${t.ok} | ${t.broken} | ${t.unknown} | ${t.unchecked} | ${t.needsReview} |`,
    ),
    '',
  ];
  const section = (title: string, items: LinkReportDto['broken']) => {
    lines.push(`## ${title} (${items.length})`, '');
    if (items.length === 0) lines.push('Nenhum.', '');
    for (const item of items) {
      const where =
        item.usedIn.map((u) => `${u.track} › ${u.topic}`).join('; ') ||
        'só em roadmaps antigos';
      lines.push(
        `- ${item.url}`,
        `  - ${item.reason ?? '—'} (HTTP ${item.httpStatus ?? '—'}), checado em ${item.checkedAt}`,
        `  - onde: ${where} · cópias em roadmaps: ${item.roadmapCopies}`,
      );
    }
    lines.push('');
  };
  section('Quebrados (ocultos para os usuários)', report.broken);
  section('Sem confirmação (revisar)', report.unknown);
  return lines.join('\n');
}

async function main() {
  const args = process.argv.slice(2);
  const outIndex = args.indexOf('--out');
  const out = outIndex >= 0 ? args[outIndex + 1] : 'link-report.md';
  const app = await NestFactory.createApplicationContext(LinkCliModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const links = app.get(LinkCheckService);
    if (!args.includes('--report-only')) {
      const result = await links.runAll();
      console.log(result.skipped ? 'Outra checagem já está rodando.' : result);
    }
    const markdown = renderReport(await links.report());
    writeFileSync(out, markdown);
    console.log(`Relatório gravado em ${out}`);
  } finally {
    await app.close();
  }
}

if (require.main === module) void main();
