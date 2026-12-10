import { cleanAdjustedRoadmap, cleanAiText } from './ai-text-guard';

describe('cleanAiText (V14)', () => {
  it.each([
    ['URL', 'Veja https://golpe.example/pix agora', 'Veja agora'],
    ['www', 'Acesse www.golpe.com hoje', 'Acesse hoje'],
    ['domínio solto', 'Pix em premio-facil.com.br/ganhe', 'Pix em'],
    ['e-mail', 'Fale com fraude@mail.com', 'Fale com'],
    ['telefone', 'Ligue (11) 98765-4321 já', 'Ligue já'],
  ])('remove %s', (_nome, entrada, saida) => {
    expect(cleanAiText(entrada, 200)).toBe(saida);
  });

  it('mantém nomes de tecnologia', () => {
    expect(cleanAiText('APIs com Node.js, Socket.io e Next.js', 200)).toBe(
      'APIs com Node.js, Socket.io e Next.js',
    );
  });

  it('corta texto longo demais', () => {
    const out = cleanAiText('a'.repeat(500), 120);
    expect(out).toHaveLength(120);
    expect(out.endsWith('…')).toBe(true);
  });
});

describe('cleanAdjustedRoadmap', () => {
  it('limpa o que é novo e deixa tópico concluído intacto', () => {
    const out = cleanAdjustedRoadmap({
      adjustmentSummary: 'Pronto! Visite www.x.com',
      modules: [
        {
          title: 'Módulo https://a.b/c',
          description: 'Desc golpe.xyz',
          topics: [
            { id: 't1', title: 'Feito www.velho.com', isCompleted: true },
            { title: 'Novo www.golpe.com', isCompleted: false },
          ],
        },
      ],
    });
    expect(out.adjustmentSummary).toBe('Pronto! Visite');
    expect(out.modules[0].title).toBe('Módulo');
    expect(out.modules[0].description).toBe('Desc');
    expect(out.modules[0].topics[0].title).toBe('Feito www.velho.com');
    expect(out.modules[0].topics[1].title).toBe('Novo');
  });
});
