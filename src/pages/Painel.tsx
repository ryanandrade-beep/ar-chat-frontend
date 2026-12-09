import { useState } from 'react';
import { CheckCheck, Clock3, Download, MessageCircleMore, MessagesSquare } from 'lucide-react';
import { api, duracao, hoje, inicioDoMes } from '../api';
import type { Departamento, Operador } from '../tipos';
import { Aviso, Topo, useCarregar } from '../components/ui';
import { ExportarDados } from '../components/Exportar';
import { mascaraTelefone } from '../mascaras';

interface Painel {
  attendances: number; openNow: number; waitingNow: number; finished: number; averageFirstResponseSeconds: number | null;
  averageWaitSeconds: number | null; averageServiceSeconds: number | null;
  perDay: Record<string, number>; perOperator: { operatorId: string | null; name: string; attendances: number }[];
  perDepartment: { departmentId: string | null; name: string; attendances: number }[];
  topContacts: { name: string; phone: string; attendances: number }[];
}

const diaAntes = (dias: number) => { const d = new Date(); d.setDate(d.getDate() - dias); return d.toLocaleDateString('sv-SE'); };
const mesPassado = () => {
  const d = new Date(); const inicio = new Date(d.getFullYear(), d.getMonth() - 1, 1); const fim = new Date(d.getFullYear(), d.getMonth(), 0);
  return [inicio.toLocaleDateString('sv-SE'), fim.toLocaleDateString('sv-SE')];
};

export function Painel() {
  const operadores = useCarregar(() => api<Operador[]>('/operators'));
  const [operador, setOperador] = useState('');
  const [departamento, setDepartamento] = useState('');
  const [exportando, setExportando] = useState(false);
  const [filtro, setFiltro] = useState<'dia' | 'semana' | 'mes' | 'passado' | 'outro'>('dia');
  const [de, setDe] = useState(hoje());
  const [ate, setAte] = useState(hoje());
  const periodo = filtro === 'dia' ? [hoje(), hoje()] : filtro === 'semana' ? [diaAntes(6), hoje()]
    : filtro === 'mes' ? [inicioDoMes(), hoje()] : filtro === 'passado' ? mesPassado() : [de, ate];
  const painel = useCarregar(() => api<Painel>(`/reports/dashboard?from=${periodo[0]}&to=${periodo[1]}${operador ? `&operatorId=${operador}` : ''}${departamento ? `&departmentId=${departamento}` : ''}`),
    [periodo[0], periodo[1], operador, departamento]);
  const departamentos = useCarregar(() => api<Departamento[]>('/departments'));
  const p = painel.dados;
  const dias = Object.entries(p?.perDay ?? {});
  const maximo = Math.max(1, ...dias.map(([, n]) => n));

  return (
    <>
      <Topo titulo="Dashboard" subtitulo="Como está o atendimento da sua equipe.">
        <button className="botao primario" onClick={() => setExportando(true)}><Download size={16} /> Exportar dados</button>
      </Topo>
      {exportando && <ExportarDados de={periodo[0]} ate={periodo[1]} inicial={{ dataset: 'attendances', filtros: { ...(operador ? { operatorId: operador } : {}), ...(departamento ? { departmentId: departamento } : {}) } }}
                                    aoFechar={() => setExportando(false)} />}
      <div className="pagina">
        <div className="cartao cartao-corpo" style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'end' }}>
          <div className="campo" style={{ minWidth: 220 }}>
            <label>Filtre por um operador</label>
            <select className="entrada" value={operador} onChange={(e) => setOperador(e.target.value)}>
              <option value="">Todos</option>
              {operadores.dados?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
          <div className="campo" style={{ minWidth: 220 }}>
            <label>Filtre por departamento</label>
            <select className="entrada" value={departamento} onChange={(e) => setDepartamento(e.target.value)}>
              <option value="">Todos</option>
              {departamentos.dados?.map((d) => <option key={d.id} value={d.id}>{d.name}{d.active ? '' : ' (inativo)'}</option>)}
            </select>
          </div>
          <div className="campo">
            <label>Período</label>
            <div className="abas">
              {([['dia', 'Hoje'], ['semana', '7 dias'], ['mes', 'Mês'], ['passado', 'Mês passado'], ['outro', 'Outro']] as const).map(([v, n]) => (
                <button key={v} className={`aba${filtro === v ? ' ativa' : ''}`} onClick={() => setFiltro(v)}>{n}</button>
              ))}
            </div>
          </div>
          {filtro === 'outro' && (
            <div className="acoes">
              <input className="entrada" type="date" value={de} max={ate || undefined} onChange={(e) => { const x = e.target.value; setDe(x); if (x && ate && x > ate) setAte(x); }} style={{ width: 160 }} aria-label="De" />
              <input className="entrada" type="date" value={ate} min={de || undefined} onChange={(e) => { const x = e.target.value; setAte(x); if (x && de && x < de) setDe(x); }} style={{ width: 160 }} aria-label="Até" />
            </div>
          )}
        </div>
        <Aviso>{painel.erro}</Aviso>
        {p && (
          <>
            <div className="grade">
              <Card titulo="Atendimentos no período" valor={p.attendances} icone={<MessagesSquare color="var(--marca)" />} />
              <Card titulo="Atendimentos abertos" valor={p.openNow} icone={<MessageCircleMore color="var(--alerta)" />} detalhe={`${p.waitingNow} aguardando ser atendido`} />
              <Card titulo="Finalizados" valor={p.finished} icone={<CheckCheck color="var(--info)" />} />
              <Card titulo="Tempo médio de espera" valor={duracao(p.averageWaitSeconds)} icone={<Clock3 color="var(--alerta)" />} detalhe="Da mensagem do cliente até o operador iniciar" />
              <Card titulo="Tempo médio de atendimento" valor={duracao(p.averageServiceSeconds)} icone={<Clock3 color="var(--marca-escura)" />} detalhe="Do início pelo operador até finalizar" />
              <Card titulo="Tempo médio de primeira resposta" valor={duracao(p.averageFirstResponseSeconds)} icone={<Clock3 color="var(--info)" />} detalhe="Da mensagem do cliente até a 1ª resposta" />
            </div>
            <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', alignItems: 'start' }}>
              <div className="cartao">
                <div className="cartao-topo"><h2>Atendimentos por dia</h2></div>
                <div className="cartao-corpo" style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 220 }}>
                  {dias.length === 0 && <div className="vazio" style={{ width: '100%' }}>Não há dados para mostrar.</div>}
                  {dias.map(([dia, n]) => (
                    <div key={dia} title={`${dia}: ${n}`} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
                      <small>{n}</small>
                      <div style={{ width: '100%', maxWidth: 36, height: `${(n / maximo) * 150}px`, background: 'var(--marca)', borderRadius: 6 }} />
                      <small style={{ color: 'var(--tinta-3)' }}>{dia.slice(8)}/{dia.slice(5, 7)}</small>
                    </div>
                  ))}
                </div>
              </div>
              <div className="cartao">
                <div className="cartao-topo"><h2>Por departamento</h2></div>
                <table className="tabela"><tbody>
                  {p.perDepartment.map((d) => <tr key={d.departmentId ?? 'nenhum'}><td>{d.name}</td><td style={{ textAlign: 'right' }}><strong>{d.attendances}</strong></td></tr>)}
                </tbody></table>
                {p.perDepartment.length === 0 && <div className="vazio">Não há dados para mostrar.</div>}
              </div>
              <div className="cartao">
                <div className="cartao-topo"><h2>Por operador</h2></div>
                <table className="tabela"><tbody>
                  {p.perOperator.map((o) => <tr key={o.operatorId ?? 'nenhum'}><td>{o.name}</td><td style={{ textAlign: 'right' }}><strong>{o.attendances}</strong></td></tr>)}
                </tbody></table>
                {p.perOperator.length === 0 && <div className="vazio">Não há dados para mostrar.</div>}
              </div>
              <div className="cartao">
                <div className="cartao-topo"><h2>Top 10 · contatos que mais geram atendimento</h2></div>
                <table className="tabela"><tbody>
                  {p.topContacts.map((c, i) => (
                    <tr key={i}><td>{i + 1}. {c.name}<br /><small style={{ color: 'var(--tinta-3)' }}>{c.phone.length > 11 ? `+${c.phone.slice(0, 2)} ${mascaraTelefone(c.phone.slice(2))}` : c.phone}</small></td>
                      <td style={{ textAlign: 'right' }}><strong>{c.attendances}</strong></td></tr>
                  ))}
                </tbody></table>
                {p.topContacts.length === 0 && <div className="vazio">Não há dados para mostrar.</div>}
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}

function Card({ titulo, valor, icone, detalhe }: { titulo: string; valor: React.ReactNode; icone: React.ReactNode; detalhe?: string }) {
  return (
    <div className="cartao indicador" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
      <div>
        <span>{titulo}</span>
        <strong>{valor}</strong>
        {detalhe && <small style={{ color: 'var(--tinta-3)' }}>{detalhe}</small>}
      </div>
      {icone}
    </div>
  );
}
