import { useEffect, useMemo, useState, type ChangeEvent, type ReactNode } from 'react';
import { Download, FileText, MessagesSquare, X } from 'lucide-react';
import { api, baixarArquivo, dataHora, duracao, hoje, inicioDoMes, reais } from '../api';
import { useSessao } from '../sessao';
import { ExportarDados } from '../components/Exportar';
import { HistoricoDoAtendimento } from '../components/Historico';
import type { Departamento, Operador } from '../tipos';
import { Aviso, Indicador, Topo, useCarregar } from '../components/ui';
import { useOrdenacao } from '../components/Ordenacao';

function useAtrasado<T>(valor: T, ms = 400) {
  const [atrasado, setAtrasado] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setAtrasado(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return atrasado;
}

function montarQuery(params: Record<string, string>) {
  return Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
}

function useFiltros<T extends Record<string, string>>(iniciais: T) {
  const padrao = { de: inicioDoMes(), ate: hoje(), busca: '', ...iniciais };
  const [valores, setValores] = useState(padrao);
  const busca = useAtrasado(valores.busca);
  const definir = (campo: keyof typeof padrao) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setValores((v) => {
      const novo = { ...v, [campo]: e.target.value };

      if (campo === 'de' && novo.de && novo.ate && novo.de > novo.ate) novo.ate = novo.de;
      if (campo === 'ate' && novo.de && novo.ate && novo.ate < novo.de) novo.de = novo.ate;
      return novo;
    });
  const limpar = () => setValores(padrao);
  const alterado = Object.entries(valores).some(([k, v]) => v !== (padrao as Record<string, string>)[k]);
  return { valores, busca, definir, limpar, alterado };
}

function CampoData({ rotulo, valor, onChange, min, max }: { rotulo: string; valor: string; min?: string; max?: string; onChange: (e: ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div className="campo" style={{ width: 160 }}>
      <label>{rotulo}</label>
      <input className="entrada" type="date" value={valor} min={min || undefined} max={max || undefined} onChange={onChange} />
    </div>
  );
}

function CampoBusca({ rotulo, valor, onChange, dica }: { rotulo: string; valor: string; dica: string; onChange: (e: ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <div className="campo" style={{ minWidth: 220, flex: 1 }}>
      <label>{rotulo}</label>
      <input className="entrada" value={valor} onChange={onChange} placeholder={dica} />
    </div>
  );
}

function CampoSelecao({ rotulo, valor, onChange, opcoes }: {
  rotulo: string; valor: string; onChange: (e: ChangeEvent<HTMLSelectElement>) => void; opcoes: [string, string][];
}) {
  return (
    <div className="campo" style={{ minWidth: 170 }}>
      <label>{rotulo}</label>
      <select className="entrada" value={valor} onChange={onChange}>
        {opcoes.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
      </select>
    </div>
  );
}

function BarraFiltros({ children, alterado, limpar }: { children: ReactNode; alterado: boolean; limpar: () => void }) {
  return (
    <div className="cartao cartao-corpo" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
      {children}
      {alterado && <button className="botao" onClick={limpar}><X size={16} /> Limpar filtros</button>}
    </div>
  );
}

function ExportarRelatorio({ caminho, nome, dataset, de, ate, filtros }: {
  caminho: string; nome: string; dataset: 'attendances' | 'campaigns'; de: string; ate: string; filtros: Record<string, string>;
}) {
  const { sessao } = useSessao();
  const [aberto, setAberto] = useState(false);
  if (sessao?.perfil !== 'client') return <BotoesExportar caminho={caminho} nome={nome} />;
  return (
    <>
      <button className="botao primario" onClick={() => setAberto(true)}><Download size={16} /> Exportar</button>
      {aberto && <ExportarDados de={de} ate={ate} inicial={{ dataset, filtros: Object.fromEntries(Object.entries(filtros).filter(([, v]) => v)) }} aoFechar={() => setAberto(false)} />}
    </>
  );
}

function BotoesExportar({ caminho, nome }: { caminho: string; nome: string }) {
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, setGerando] = useState<string | null>(null);
  const baixar = (formato: 'csv' | 'pdf') => {
    setErro(null);
    setGerando(formato);
    baixarArquivo(`${caminho}&format=${formato}`, `${nome}.${formato}`)
      .catch((e) => setErro(e.message))
      .finally(() => setGerando(null));
  };
  return (
    <>
      <button className="botao" disabled={gerando !== null} onClick={() => baixar('csv')}><Download size={16} /> CSV</button>
      <button className="botao primario" disabled={gerando !== null} onClick={() => baixar('pdf')}>
        <FileText size={16} /> {gerando === 'pdf' ? 'Gerando...' : 'PDF'}
      </button>
      {erro && <span className="selo vermelho">{erro}</span>}
    </>
  );
}

interface LinhaAtendimento {
  id: string; recipient: string; startedBy: string; openedAt: string; firstResponseAt: string | null; finishedAt: string;
  firstResponseSeconds: number | null; waitSeconds: number | null; serviceSeconds: number | null; messagesSent: number; messagesReceived: number;
  departmentId: string | null;
}
interface RelAtendimentos {
  total: number; startedByCustomer: number; averageFirstResponseSeconds: number | null; averageWaitSeconds: number | null; averageServiceSeconds: number | null;
  averageMessages: number; attendances: LinhaAtendimento[];
}

export function RelatorioAtendimentos() {
  const { sessao } = useSessao();
  const dono = sessao?.perfil === 'client';
  const operadores = useCarregar(() => (dono ? api<Operador[]>('/operators') : Promise.resolve([] as Operador[])), [dono]);
  const departamentos = useCarregar(() => (dono ? api<Departamento[]>('/departments') : Promise.resolve([] as Departamento[])), [dono]);
  const nomeDoDepartamento = (id: string | null) => departamentos.dados?.find((d) => d.id === id)?.name ?? '—';
  const f = useFiltros({ operador: '', origem: '', departamento: '' });
  const v = f.valores;
  const query = montarQuery({ from: v.de, to: v.ate, operatorId: v.operador, departmentId: v.departamento, startedBy: v.origem, search: f.busca });
  const r = useCarregar(() => api<RelAtendimentos>(`/reports/attendances?${query}`), [query]);
  const [historicoId, setHistoricoId] = useState<string | null>(null);
  const { ordenados, Th } = useOrdenacao(r.dados?.attendances, {
    cliente: (a) => a.recipient,
    departamento: (a) => nomeDoDepartamento(a.departmentId),
    iniciado: (a) => a.startedBy === 'customer' ? 'Cliente final' : 'Empresa',
    inicio: (a) => a.openedAt,
    resposta: (a) => a.firstResponseSeconds,
    espera: (a) => a.waitSeconds,
    atendimento: (a) => a.serviceSeconds,
    enviadas: (a) => a.messagesSent,
    recebidas: (a) => a.messagesReceived,
  });
  return (
    <>
      <Topo titulo="Atendimentos finalizados" subtitulo="Tempo até a primeira resposta e duração dos atendimentos do período.">
        <ExportarRelatorio caminho={`/reports/attendances?${query}`} nome={`atendimentos-${v.de}-a-${v.ate}`} dataset="attendances"
          de={v.de} ate={v.ate} filtros={{ operatorId: v.operador, departmentId: v.departamento, startedBy: v.origem, search: f.busca }} />
      </Topo>
      {historicoId && <HistoricoDoAtendimento atendimentoId={historicoId} aoFechar={() => setHistoricoId(null)} />}
      <div className="pagina">
        <BarraFiltros alterado={f.alterado} limpar={f.limpar}>
          <CampoData rotulo="De" valor={v.de} max={v.ate} onChange={f.definir('de')} />
          <CampoData rotulo="Até" valor={v.ate} min={v.de} onChange={f.definir('ate')} />
          {dono && (
            <CampoSelecao rotulo="Operador" valor={v.operador} onChange={f.definir('operador')}
              opcoes={[['', 'Todos'], ...(operadores.dados ?? []).map((o): [string, string] => [o.id, o.name])]} />
          )}
          {dono && (
            <CampoSelecao rotulo="Departamento" valor={v.departamento} onChange={f.definir('departamento')}
              opcoes={[['', 'Todos'], ...(departamentos.dados ?? []).map((d): [string, string] => [d.id, d.name])]} />
          )}
          <CampoSelecao rotulo="Iniciado por" valor={v.origem} onChange={f.definir('origem')}
            opcoes={[['', 'Todos'], ['customer', 'Cliente final'], ['company', 'Empresa']]} />
          <CampoBusca rotulo="Contato" valor={v.busca} onChange={f.definir('busca')} dica="Nome ou telefone" />
        </BarraFiltros>
        <Aviso>{r.erro}</Aviso>
        {r.dados && (
          <>
            <div className="grade">
              <Indicador rotulo="Finalizados" valor={r.dados.total} />
              <Indicador rotulo="Iniciados pelo cliente final" valor={r.dados.startedByCustomer} />
              <Indicador rotulo="1ª resposta (média)" valor={duracao(r.dados.averageFirstResponseSeconds)} />
              <Indicador rotulo="Espera até iniciar (média)" valor={duracao(r.dados.averageWaitSeconds)} />
              <Indicador rotulo="Tempo de atendimento (média)" valor={duracao(r.dados.averageServiceSeconds)} />
            </div>
            <div className="cartao tabela-rolagem">
              <table className="tabela">
                <thead><tr><Th coluna="cliente">Cliente final</Th><Th coluna="departamento">Departamento</Th><Th coluna="iniciado">Iniciado por</Th><Th coluna="inicio">Início</Th><Th coluna="resposta">1ª resposta</Th><Th coluna="espera">Espera</Th><Th coluna="atendimento">Atendimento</Th><Th coluna="enviadas">Enviadas</Th><Th coluna="recebidas">Recebidas</Th><th></th></tr></thead>
                <tbody>
                  {ordenados.map((a) => (
                    <tr key={a.id}>
                      <td>{a.recipient}</td>
                      <td>{nomeDoDepartamento(a.departmentId)}</td>
                      <td><span className="selo">{a.startedBy === 'customer' ? 'Cliente final' : 'Empresa'}</span></td>
                      <td>{dataHora(a.openedAt)}</td>
                      <td>{duracao(a.firstResponseSeconds)}</td>
                      <td>{duracao(a.waitSeconds)}</td>
                      <td>{duracao(a.serviceSeconds)}</td>
                      <td>{a.messagesSent}</td>
                      <td>{a.messagesReceived}</td>
                      <td><button className="botao pequeno" onClick={() => setHistoricoId(a.id)}><MessagesSquare size={14} /> Histórico</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {r.dados.attendances.length === 0 && <div className="vazio">Nenhum atendimento finalizado no período.</div>}
            </div>
          </>
        )}
      </div>
    </>
  );
}

interface LinhaCampanha {
  id: string; name: string; createdAt: string; recipients: number; delivered: number; read: number; failed: number; pending: number;
  netCost: number; deliveryRate: number | null; readRate: number | null; costPerDelivered: number | null;
}
interface RelCampanhas { totalRecipients: number; netCost: number; deliveryRate: number | null; readRate: number | null; campaigns: LinhaCampanha[] }
const pct = (v: number | null) => (v == null ? '—' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`);

export function RelatorioCampanhas() {
  const f = useFiltros({ prioridade: '', conteudo: '' });
  const v = f.valores;
  const query = montarQuery({ from: v.de, to: v.ate, priority: v.prioridade, content: v.conteudo, search: f.busca });
  const r = useCarregar(() => api<RelCampanhas>(`/reports/campaigns?${query}`), [query]);
  const { ordenados, Th } = useOrdenacao(r.dados?.campaigns, {
    campanha: (c) => c.name,
    data: (c) => c.createdAt,
    destinatarios: (c) => c.recipients,
    entregues: (c) => c.delivered,
    lidas: (c) => c.read,
    falhas: (c) => c.failed,
    pendentes: (c) => c.pending,
    custo: (c) => c.netCost,
    custoEntregue: (c) => c.costPerDelivered,
  });
  return (
    <>
      <Topo titulo="Desempenho das campanhas" subtitulo="Entregas, leituras e custo por mensagem entregue.">
        <ExportarRelatorio caminho={`/reports/campaigns?${query}`} nome={`campanhas-${v.de}-a-${v.ate}`} dataset="campaigns"
          de={v.de} ate={v.ate} filtros={{ priority: v.prioridade, content: v.conteudo, search: f.busca }} />
      </Topo>
      <div className="pagina">
        <BarraFiltros alterado={f.alterado} limpar={f.limpar}>
          <CampoData rotulo="De" valor={v.de} max={v.ate} onChange={f.definir('de')} />
          <CampoData rotulo="Até" valor={v.ate} min={v.de} onChange={f.definir('ate')} />
          <CampoSelecao rotulo="Prioridade" valor={v.prioridade} onChange={f.definir('prioridade')}
            opcoes={[['', 'Todas'], ['normal', 'Normal'], ['urgent', 'Urgente']]} />
          <CampoSelecao rotulo="Conteúdo" valor={v.conteudo} onChange={f.definir('conteudo')}
            opcoes={[['', 'Todos'], ['media', 'Com mídia'], ['text', 'Só texto']]} />
          <CampoBusca rotulo="Campanha" valor={v.busca} onChange={f.definir('busca')} dica="Nome da campanha" />
        </BarraFiltros>
        <Aviso>{r.erro}</Aviso>
        {r.dados && (
          <>
            <div className="grade">
              <Indicador rotulo="Destinatários" valor={r.dados.totalRecipients} />
              <Indicador rotulo="Custo líquido" valor={reais(r.dados.netCost)} />
              <Indicador rotulo="Taxa de entrega" valor={pct(r.dados.deliveryRate)} />
              <Indicador rotulo="Taxa de leitura" valor={pct(r.dados.readRate)} />
            </div>
            <div className="cartao tabela-rolagem">
              <table className="tabela">
                <thead><tr><Th coluna="campanha">Campanha</Th><Th coluna="data">Data</Th><Th coluna="destinatarios">Destinatários</Th><Th coluna="entregues">Entregues</Th><Th coluna="lidas">Lidas</Th><Th coluna="falhas">Falhas</Th><Th coluna="pendentes">Pendentes</Th><Th coluna="custo">Custo líquido</Th><Th coluna="custoEntregue">Custo/entregue</Th></tr></thead>
                <tbody>
                  {ordenados.map((c) => (
                    <tr key={c.id}>
                      <td>{c.name}</td><td>{dataHora(c.createdAt)}</td><td>{c.recipients}</td><td>{c.delivered}</td>
                      <td>{c.read}</td><td>{c.failed}</td><td>{c.pending}</td><td>{reais(c.netCost)}</td>
                      <td>{c.costPerDelivered == null ? '—' : reais(c.costPerDelivered)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {r.dados.campaigns.length === 0 && <div className="vazio">Nenhuma campanha no período.</div>}
            </div>
          </>
        )}
      </div>
    </>
  );
}

interface LinhaFaturamento {
  clientId: string; name: string; planType: string; messages: number; urgentPercentage: number; grossRevenue: number;
  refunds: number; netRevenue: number; averageTicket: number | null; share: number | null;
}
interface RelFaturamento { totalMessages: number; grossRevenue: number; refunds: number; netRevenue: number; clients: LinhaFaturamento[] }

export function RelatorioFaturamento() {
  const f = useFiltros({ plano: '' });
  const v = f.valores;
  const query = montarQuery({ from: v.de, to: v.ate, planType: v.plano, search: f.busca });
  const r = useCarregar(() => api<RelFaturamento>(`/reports/revenue?${query}`), [query]);
  const linhas = useMemo(() => r.dados?.clients.map((c, i) => ({ ...c, posicao: i + 1 })), [r.dados]);
  const { ordenados, Th } = useOrdenacao(linhas, {
    posicao: (c) => c.posicao,
    cliente: (c) => c.name,
    plano: (c) => c.planType === 'prepaid' ? 'Pré-pago' : 'Pós-pago',
    mensagens: (c) => c.messages,
    urgentes: (c) => c.urgentPercentage,
    bruto: (c) => c.grossRevenue,
    estornos: (c) => c.refunds,
    liquido: (c) => c.netRevenue,
    ticket: (c) => c.averageTicket,
    participacao: (c) => c.share,
  });
  return (
    <>
      <Topo titulo="Faturamento por cliente" subtitulo="Ranking pela receita líquida (débitos − estornos).">
        <BotoesExportar caminho={`/reports/revenue?${query}`} nome={`faturamento-${v.de}-a-${v.ate}`} />
      </Topo>
      <div className="pagina">
        <BarraFiltros alterado={f.alterado} limpar={f.limpar}>
          <CampoData rotulo="De" valor={v.de} max={v.ate} onChange={f.definir('de')} />
          <CampoData rotulo="Até" valor={v.ate} min={v.de} onChange={f.definir('ate')} />
          <CampoSelecao rotulo="Plano" valor={v.plano} onChange={f.definir('plano')}
            opcoes={[['', 'Todos'], ['prepaid', 'Pré-pago'], ['postpaid', 'Pós-pago']]} />
          <CampoBusca rotulo="Cliente" valor={v.busca} onChange={f.definir('busca')} dica="Nome do cliente" />
        </BarraFiltros>
        <Aviso>{r.erro}</Aviso>
        {r.dados && (
          <>
            <div className="grade">
              <Indicador rotulo="Mensagens" valor={r.dados.totalMessages} />
              <Indicador rotulo="Receita bruta" valor={reais(r.dados.grossRevenue)} />
              <Indicador rotulo="Estornos" valor={reais(r.dados.refunds)} />
              <Indicador rotulo="Receita líquida" valor={reais(r.dados.netRevenue)} />
            </div>
            <div className="cartao tabela-rolagem">
              <table className="tabela">
                <thead><tr><Th coluna="posicao">#</Th><Th coluna="cliente">Cliente</Th><Th coluna="plano">Plano</Th><Th coluna="mensagens">Mensagens</Th><Th coluna="urgentes">% urgentes</Th><Th coluna="bruto">Bruto</Th><Th coluna="estornos">Estornos</Th><Th coluna="liquido">Líquido</Th><Th coluna="ticket">Ticket médio</Th><Th coluna="participacao">Participação</Th></tr></thead>
                <tbody>
                  {ordenados.map((c) => (
                    <tr key={c.clientId}>
                      <td>{c.posicao}</td><td>{c.name}</td><td><span className="selo">{c.planType === 'prepaid' ? 'Pré-pago' : 'Pós-pago'}</span></td>
                      <td>{c.messages}</td><td>{pct(c.urgentPercentage)}</td><td>{reais(c.grossRevenue)}</td><td>{reais(c.refunds)}</td>
                      <td><strong>{reais(c.netRevenue)}</strong></td><td>{c.averageTicket == null ? '—' : reais(c.averageTicket)}</td><td>{pct(c.share)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {r.dados.clients.length === 0 && <div className="vazio">Sem movimentação no período.</div>}
            </div>
          </>
        )}
      </div>
    </>
  );
}
