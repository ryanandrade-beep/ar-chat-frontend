import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

type Valor = string | number | boolean | Date | null | undefined;
type Direcao = 'asc' | 'desc';

const comparar = (a: Valor, b: Valor) => {
  if (a == null || a === '') return b == null || b === '' ? 0 : 1;
  if (b == null || b === '') return -1;
  if (a instanceof Date || b instanceof Date) return new Date(a as Date).getTime() - new Date(b as Date).getTime();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  const sa = String(a), sb = String(b);
  const da = Date.parse(sa), db = Date.parse(sb);
  if (/^\d{4}-\d{2}-\d{2}/.test(sa) && /^\d{4}-\d{2}-\d{2}/.test(sb) && !isNaN(da) && !isNaN(db)) return da - db;
  return sa.localeCompare(sb, 'pt-BR', { numeric: true, sensitivity: 'base' });
};

export function useOrdenacao<T>(dados: T[] | undefined | null, colunas: Record<string, (item: T) => Valor>) {
  const [ordem, setOrdem] = useState<{ coluna: string; direcao: Direcao } | null>(null);

  const ordenados = useMemo(() => {
    const lista = dados ?? [];
    if (!ordem || !colunas[ordem.coluna]) return lista;
    const valor = colunas[ordem.coluna];
    const sinal = ordem.direcao === 'asc' ? 1 : -1;
    return [...lista].sort((x, y) => {
      const a = valor(x), b = valor(y);
      const vazioA = a == null || a === '', vazioB = b == null || b === '';
      if (vazioA || vazioB) return comparar(a, b);
      return comparar(a, b) * sinal;
    });
  }, [dados, ordem]);

  const alternar = (coluna: string) =>
    setOrdem((atual) => !atual || atual.coluna !== coluna ? { coluna, direcao: 'asc' }
      : atual.direcao === 'asc' ? { coluna, direcao: 'desc' } : null);

  function Th({ coluna, children, style }: { coluna: string; children: ReactNode; style?: CSSProperties }) {
    const ativa = ordem?.coluna === coluna ? ordem.direcao : null;
    const Icone = ativa === 'asc' ? ArrowUp : ativa === 'desc' ? ArrowDown : ArrowUpDown;
    return (
      <th style={style} aria-sort={ativa === 'asc' ? 'ascending' : ativa === 'desc' ? 'descending' : 'none'}>
        <button type="button" onClick={() => alternar(coluna)} title="Ordenar"
                style={{ all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, font: 'inherit', color: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit' }}>
          {children}
          <Icone size={12} style={{ opacity: ativa ? 1 : 0.35, flexShrink: 0 }} aria-hidden />
        </button>
      </th>
    );
  }

  return { ordenados, Th };
}
