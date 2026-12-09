export type Tema = 'light' | 'dark';

const CHAVE = 'archat-tema';

export function temaAtual(): Tema {
  try {
    return localStorage.getItem(CHAVE) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function aplicarTema(tema: Tema) {
  document.documentElement.setAttribute('data-tema', tema);
  try {
    localStorage.setItem(CHAVE, tema);
  } catch {
  }
}
