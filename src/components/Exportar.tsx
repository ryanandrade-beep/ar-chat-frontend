import { useEffect, useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Table2 } from 'lucide-react';
import { api, baixarArquivo } from '../api';
import type { Departamento, Operador } from '../tipos';
import { Aviso, Campo, Modal, useCarregar } from './ui';

interface Coluna { key: string; title: string; width: number }
interface Conjunto { key: 'attendances' | 'campaigns' | 'payments' | 'contacts'; title: string; usesPeriod: boolean; columns: Coluna[] }
type Formato = 'xlsx' | 'csv' | 'pdf';

const FORMATOS: { id: Formato; nome: string; dica: string; icone: typeof Table2 }[] = [
  { id: 'xlsx', nome: 'Excel', dica: '.xlsx', icone: FileSpreadsheet },
  { id: 'csv', nome: 'CSV', dica: '.csv', icone: Table2 },
  { id: 'pdf', nome: 'PDF', dica: '.pdf', icone: FileText },
];

export interface ExportacaoInicial { dataset: Conjunto['key']; filtros: Record<string, string> }

export function ExportarDados({ de, ate, inicial, aoFechar }: {
  de: string; ate: string; inicial?: ExportacaoInicial; aoFechar: () => void;
}) {
  const catalogo = useCarregar(() => api<Conjunto[]>('/exports'));
  const operadores = useCarregar(() => api<Operador[]>('/operators'));
  const etiquetas = useCarregar(() => api<string[]>('/recipients/tags'));
  const departamentos = useCarregar(() => api<Departamento[]>('/departments'));

  const [chave, setChave] = useState<Conjunto['key']>(inicial?.dataset ?? 'attendances');
  const [formato, setFormato] = useState<Formato>('xlsx');
  const [periodo, setPeriodo] = useState({ de, ate });
  const [colunas, setColunas] = useState<string[]>([]);
  const [f, setF] = useState<Record<string, string>>(inicial?.filtros ?? {});
  const primeira = useRef(true);
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);

  const conjunto = catalogo.dados?.find((c) => c.key === chave);
  useEffect(() => {
    if (conjunto) setColunas(conjunto.columns.map((c) => c.key));
    if (conjunto && primeira.current && inicial) primeira.current = false;
    else if (conjunto) setF({});
    setErro(null);
  }, [conjunto?.key]);

  const definir = (k: string, v: string) => setF((atual) => ({ ...atual, [k]: v }));
  const marcadas = conjunto ? conjunto.columns.filter((c) => colunas.includes(c.key)) : [];
  const periodoInvalido = !!conjunto?.usesPeriod && (!periodo.de || !periodo.ate || periodo.ate < periodo.de);

  const baixar = async () => {
    if (!conjunto) return;
    setErro(null);
    setGerando(true);
    try {
      const q = new URLSearchParams({ format: formato, columns: marcadas.map((c) => c.key).join(',') });
      if (conjunto.usesPeriod) { q.set('from', periodo.de); q.set('to', periodo.ate); }
      Object.entries(f).forEach(([k, v]) => { if (v) q.set(k, v); });
      const nome = conjunto.usesPeriod ? `${conjunto.key}-${periodo.de}-a-${periodo.ate}` : `${conjunto.key}-${new Date().toLocaleDateString('sv-SE')}`;
      await baixarArquivo(`/exports/${conjunto.key}?${q}`, `${nome}.${formato}`);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setGerando(false);
    }
  };

  return (
    <Modal titulo="Exportar dados" aoFechar={aoFechar}>
      <div className="formulario">
        <Aviso>{catalogo.erro}</Aviso>
        <Campo rotulo="O que exportar">
          <div className="abas">
            {(catalogo.dados ?? []).map((c) => (
              <button key={c.key} type="button" className={`aba${c.key === chave ? ' ativa' : ''}`} onClick={() => setChave(c.key)}>{c.title}</button>
            ))}
          </div>
        </Campo>

        {conjunto?.usesPeriod && (
          <div className="linha-form">
            <Campo rotulo="De"><input className="entrada" type="date" value={periodo.de} max={periodo.ate || undefined} onChange={(e) => { const x = e.target.value; setPeriodo({ de: x, ate: x && periodo.ate && x > periodo.ate ? x : periodo.ate }); }} /></Campo>
            <Campo rotulo="Até"><input className="entrada" type="date" value={periodo.ate} min={periodo.de || undefined} onChange={(e) => { const x = e.target.value; setPeriodo({ ate: x, de: x && periodo.de && x < periodo.de ? x : periodo.de }); }} /></Campo>
          </div>
        )}

        {chave === 'attendances' && (
          <div className="linha-form">
            <Campo rotulo="Operador">
              <select className="entrada" value={f.operatorId ?? ''} onChange={(e) => definir('operatorId', e.target.value)}>
                <option value="">Todos</option>
                {(operadores.dados ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Departamento">
              <select className="entrada" value={f.departmentId ?? ''} onChange={(e) => definir('departmentId', e.target.value)}>
                <option value="">Todos</option>
                {(departamentos.dados ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </Campo>
          </div>
        )}
        {chave === 'attendances' && (
          <div className="linha-form">
            <Campo rotulo="Iniciado por">
              <select className="entrada" value={f.startedBy ?? ''} onChange={(e) => definir('startedBy', e.target.value)}>
                <option value="">Todos</option><option value="customer">Cliente final</option><option value="company">Empresa</option>
              </select>
            </Campo>
          </div>
        )}
        {chave === 'campaigns' && (
          <div className="linha-form">
            <Campo rotulo="Prioridade">
              <select className="entrada" value={f.priority ?? ''} onChange={(e) => definir('priority', e.target.value)}>
                <option value="">Todas</option><option value="normal">Normal</option><option value="urgent">Urgente</option>
              </select>
            </Campo>
            <Campo rotulo="Conteúdo">
              <select className="entrada" value={f.content ?? ''} onChange={(e) => definir('content', e.target.value)}>
                <option value="">Todos</option><option value="text">Somente texto</option><option value="media">Com mídia</option>
              </select>
            </Campo>
          </div>
        )}
        {chave === 'payments' && (
          <Campo rotulo="Tipo de pagamento">
            <select className="entrada" value={f.type ?? ''} onChange={(e) => definir('type', e.target.value)}>
              <option value="">Recargas e mensalidades</option><option value="credit">Somente recargas de crédito</option><option value="monthly_fee">Somente mensalidades do plano</option>
            </select>
          </Campo>
        )}
        {chave === 'contacts' && (
          <>
            <div className="linha-form">
              <Campo rotulo="Etiqueta">
                <select className="entrada" value={f.tag ?? ''} onChange={(e) => definir('tag', e.target.value)}>
                  <option value="">Todas</option>
                  {(etiquetas.dados ?? []).map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Aceita ofertas">
                <select className="entrada" value={f.accepts ?? ''} onChange={(e) => definir('accepts', e.target.value)}>
                  <option value="">Todos</option><option value="yes">Sim</option><option value="no">Não</option>
                </select>
              </Campo>
            </div>
            <Campo rotulo="Tipo">
              <select className="entrada" value={f.type ?? ''} onChange={(e) => definir('type', e.target.value)}>
                <option value="">Contatos e grupos</option><option value="contact">Somente contatos</option><option value="group">Somente grupos</option>
              </select>
            </Campo>
          </>
        )}
        {chave !== 'payments' && (
          <Campo rotulo={chave === 'contacts' ? 'Nome ou telefone' : chave === 'campaigns' ? 'Nome da campanha' : 'Nome ou telefone do contato'}>
            <input className="entrada" value={f.search ?? ''} onChange={(e) => definir('search', e.target.value)} placeholder="Opcional" />
          </Campo>
        )}

        {conjunto && (
          <Campo rotulo={`Colunas (${marcadas.length} de ${conjunto.columns.length})`}>
            <div className="acoes" style={{ marginBottom: 6 }}>
              <button type="button" className="botao pequeno" onClick={() => setColunas(conjunto.columns.map((c) => c.key))}>Todas</button>
              <button type="button" className="botao pequeno" onClick={() => setColunas([])}>Nenhuma</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '6px 12px' }}>
              {conjunto.columns.map((c) => (
                <label key={c.key} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input type="checkbox" checked={colunas.includes(c.key)}
                         onChange={(e) => setColunas(e.target.checked ? [...colunas, c.key] : colunas.filter((x) => x !== c.key))} />
                  {c.title}
                </label>
              ))}
            </div>
          </Campo>
        )}

        <Campo rotulo="Formato do arquivo">
          <div className="abas">
            {FORMATOS.map(({ id, nome, dica, icone: Icone }) => (
              <button key={id} type="button" className={`aba${formato === id ? ' ativa' : ''}`} onClick={() => setFormato(id)}>
                <Icone size={15} /> {nome} <small>{dica}</small>
              </button>
            ))}
          </div>
        </Campo>

        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={baixar} disabled={gerando || !conjunto || marcadas.length === 0 || periodoInvalido}>
            <Download size={16} /> {gerando ? 'Gerando…' : 'Baixar arquivo'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
