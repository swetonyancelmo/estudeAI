import { passwordProblem } from './password-policy';

describe('passwordProblem (V13)', () => {
  it.each([
    ['curta', 'abc123'],
    ['das mais usadas', 'password1'],
    ['comum no Brasil', 'Senha123'],
    ['um caractere repetido', 'aaaaaaaaaa'],
    ['com o e-mail dentro', 'MariaSilva2026!'],
  ])('recusa senha %s', (_nome, senha) => {
    expect(passwordProblem(senha, 'mariasilva@gmail.com')).not.toBeNull();
  });

  it('recusa mais de 72 bytes (bcrypt ignoraria o resto)', () => {
    expect(passwordProblem('ç'.repeat(40), 'a@b.c')).not.toBeNull();
  });

  it('aceita senha razoável', () => {
    expect(
      passwordProblem('trilha-de-estudo-42', 'mariasilva@gmail.com'),
    ).toBeNull();
  });
});
