import { useEffect, useState } from 'react';
import { BadgeDollarSign, CircleDollarSign, Plus, RefreshCw, Smartphone, Trash2, Users } from 'lucide-react';
import type { Plano } from './Planos';
import type { DadosAssinatura } from './Assinatura';
import { digitos, documentoValido, mascaraCnpj, mascaraCpf, mascaraTelefone } from '../mascaras';
import { api, dataHora, reais } from '../api';
import type { Administrador, Cliente } from '../tipos';
import { Aviso, Campo, Indicador, Modal, Topo, useCarregar } from '../components/ui';
import { useOrdenacao } from '../components/Ordenacao';

export function Clientes() {
  const clientes = useCarregar(() => api<Cliente[]>('/clients'));
  const [novo, setNovo] = useState(false);
  const [financeiro, setFinanceiro] = useState<Cliente | null>(null);
  const [equipeDe, setEquipeDe] = useState<Cliente | null>(null);
  const [planoDe, setPlanoDe] = useState<Cliente | null>(null);
  const [whatsDe, setWhatsDe] = useState<Cliente | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const { ordenados, Th } = useOrdenacao(clientes.dados, {
    cliente: (c) => c.name,
    documento: (c) => c.documentId,
    plano: (c) => c.planType === 'prepaid' ? 'Pré-pago' : 'Pós-pago',
    saldo: (c) => c.planType === 'prepaid' ? c.balance : c.monthlyUsage,
    disponivel: (c) => c.available,
    situacao: (c) => c.active,
  });

  const alternar = async (c: Cliente) => {
    setErro(null);
    try {
      await api(`/clients/${c.id}`, { metodo: 'PUT', corpo: { name: c.name, active: !c.active } });
      clientes.recarregar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  return (
    <>
      <Topo titulo="Clientes e créditos" subtitulo="Todas as empresas da plataforma, com responsável, equipe, saldo (pré-pago) ou limite mensal (pós-pago).">
        <button className="botao primario" onClick={() => setNovo(true)}><Plus size={16} /> Novo cliente</button>
      </Topo>
      <div className="pagina">
        <Aviso>{erro ?? clientes.erro}</Aviso>
        <div className="cartao tabela-rolagem">
          <table className="tabela">
            <thead><tr><Th coluna="cliente">Cliente</Th><Th coluna="documento">Documento</Th><Th coluna="plano">Plano</Th><Th coluna="saldo">Saldo / consumo</Th><Th coluna="disponivel">Disponível</Th><Th coluna="situacao">Situação</Th><th></th></tr></thead>
            <tbody>
              {ordenados.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong><div><small style={{ color: 'var(--tinta-3)' }}>desde {dataHora(c.createdAt)}</small></div></td>
                  <td>{c.documentType} {c.documentType === 'CPF' ? mascaraCpf(c.documentId) : mascaraCnpj(c.documentId)}</td>
                  <td><span className="selo">{c.planType === 'prepaid' ? 'Pré-pago' : 'Pós-pago'}</span></td>
                  <td>{c.planType === 'prepaid' ? reais(c.balance) : `${reais(c.monthlyUsage)} de ${reais(c.limit)}`}</td>
                  <td><strong>{reais(c.available)}</strong></td>
                  <td>{c.active ? <span className="selo verde">Ativo</span> : <span className="selo vermelho">Inativo</span>}</td>
                  <td>
                    <div className="acoes" style={{ justifyContent: 'flex-end' }}>
                      <button className="botao pequeno" onClick={() => setWhatsDe(c)}><Smartphone size={15} /> WhatsApp</button>
                      <button className="botao pequeno" onClick={() => setPlanoDe(c)}><BadgeDollarSign size={15} /> Plano</button>
                      <button className="botao pequeno" onClick={() => setEquipeDe(c)}><Users size={15} /> Equipe</button>
                      <button className="botao pequeno" onClick={() => setFinanceiro(c)}><CircleDollarSign size={15} /> Créditos e limite</button>
                      <button className="botao pequeno" onClick={() => alternar(c)}>{c.active ? 'Desativar' : 'Ativar'}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {clientes.dados?.length === 0 && <div className="vazio">Nenhum cliente cadastrado.</div>}
        </div>
      </div>
      {novo && <NovoCliente aoFechar={() => setNovo(false)} aoSalvar={() => { setNovo(false); clientes.recarregar(); }} />}
      {whatsDe && <InstanciaDaWorkspace cliente={whatsDe} aoFechar={() => setWhatsDe(null)} />}
      {planoDe && <PlanoDaWorkspace cliente={planoDe} aoFechar={() => setPlanoDe(null)} aoMudar={() => clientes.recarregar()} />}
      {equipeDe && <Equipe cliente={equipeDe} aoFechar={() => setEquipeDe(null)} />}
      {financeiro && <Financeiro cliente={financeiro} aoFechar={() => setFinanceiro(null)} aoMudar={() => clientes.recarregar()} />}
    </>
  );
}

function NovoCliente({ aoFechar, aoSalvar }: { aoFechar: () => void; aoSalvar: () => void }) {
  const [f, setF] = useState({ name: '', documentId: '', documentType: 'CNPJ', planType: 'prepaid', initialAmount: '' });
  const [erro, setErro] = useState<string | null>(null);
  const salvar = async () => {
    setErro(null);
    if (!documentoValido(f.documentId, f.documentType as 'CPF' | 'CNPJ')) return setErro(`${f.documentType} inválido`);
    try {
      await api('/clients', { corpo: { ...f, documentId: digitos(f.documentId), initialAmount: Number(f.initialAmount || 0) } });
      aoSalvar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  return (
    <Modal titulo="Novo cliente" aoFechar={aoFechar}>
      <div className="formulario">
        <Campo rotulo="Nome / razão social"><input className="entrada" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Campo>
        <div className="linha-form" style={{ gridTemplateColumns: '110px 1fr' }}>
          <Campo rotulo="Tipo"><select className="entrada" value={f.documentType} onChange={(e) => setF({ ...f, documentType: e.target.value, documentId: '' })}><option>CNPJ</option><option>CPF</option></select></Campo>
          <Campo rotulo="Documento"><input className="entrada" value={f.documentId} inputMode="numeric"
                 placeholder={f.documentType === 'CNPJ' ? '00.000.000/0000-00' : '000.000.000-00'}
                 onChange={(e) => setF({ ...f, documentId: f.documentType === 'CNPJ' ? mascaraCnpj(e.target.value) : mascaraCpf(e.target.value) })} /></Campo>
        </div>
        <div className="linha-form">
          <Campo rotulo="Plano"><select className="entrada" value={f.planType} onChange={(e) => setF({ ...f, planType: e.target.value })}><option value="prepaid">Pré-pago</option><option value="postpaid">Pós-pago</option></select></Campo>
          <Campo rotulo={f.planType === 'prepaid' ? 'Saldo inicial (R$)' : 'Limite mensal (R$)'}><input className="entrada" type="number" min="0" step="0.01" value={f.initialAmount} onChange={(e) => setF({ ...f, initialAmount: e.target.value })} /></Campo>
        </div>
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={salvar}>Cadastrar</button>
        </div>
      </div>
    </Modal>
  );
}

function Financeiro({ cliente, aoFechar, aoMudar }: { cliente: Cliente; aoFechar: () => void; aoMudar: () => void }) {
  const [c, setC] = useState(cliente);
  const [valor, setValor] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const prepago = c.planType === 'prepaid';

  const executar = async (caminho: string, metodo: string, corpo: unknown, mensagem: string) => {
    setErro(null);
    setOk(null);
    try {
      await api(`/clients/${c.id}/${caminho}`, { metodo, corpo });
      setC(await api<Cliente>(`/clients/${c.id}`));
      setValor('');
      setOk(mensagem);
      aoMudar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  return (
    <Modal titulo={`Créditos e limite · ${c.name}`} aoFechar={aoFechar}>
      <div className="formulario">
        <div className="grade" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <Indicador rotulo={prepago ? 'Saldo' : 'Consumo do mês'} valor={reais(prepago ? c.balance : c.monthlyUsage)} />
          <Indicador rotulo={prepago ? 'Disponível' : `Limite ${reais(c.limit)}`} valor={reais(c.available)} />
        </div>
        <Campo rotulo={prepago ? 'Adicionar crédito (R$)' : 'Novo limite mensal (R$)'}>
          <input className="entrada" type="number" min="0" step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} />
        </Campo>
        <div className="acoes">
          {prepago
            ? <button className="botao primario" disabled={!valor} onClick={() => executar('credits', 'POST', { amount: Number(valor) }, 'Crédito adicionado.')}>Adicionar crédito</button>
            : <button className="botao primario" disabled={!valor} onClick={() => executar('limit', 'PUT', { limit: Number(valor) }, 'Limite ajustado.')}>Ajustar limite</button>}
          <button className="botao" onClick={() => executar('plan', 'PUT', prepago ? { planType: 'postpaid', limit: Number(valor || 0) } : { planType: 'prepaid' },
            `Plano convertido para ${prepago ? 'pós-pago' : 'pré-pago'}.`)}>
            Converter para {prepago ? 'pós-pago' : 'pré-pago'}
          </button>
        </div>
        <Aviso tipo="ok">{ok}</Aviso>
        <Aviso>{erro}</Aviso>
      </div>
    </Modal>
  );
}

interface Fila { pendingUrgent: number; pendingNormal: number; sent: number; temporaryFailures: number; definitiveFailures: number; averageWaitMs: number; messagesByStatus: Record<string, number>; generatedAt: string }

const STATUS_FILA: Record<string, [string, string]> = {
  queued: ['Na fila', 'amarelo'], processing: ['Processando', 'amarelo'], sent: ['Enviadas', ''],
  delivered: ['Entregues', 'verde'], read: ['Lidas', 'verde'], failed: ['Falhas', 'vermelho'],
};
const STATUS_ENVIO: Record<string, [string, string]> = {
  ENFILEIRADA: ['Na fila', 'amarelo'], PROCESSANDO: ['Processando', 'amarelo'], ENVIADA: ['Enviada', ''],
  ENTREGUE: ['Entregue', 'verde'], LIDA: ['Lida', 'verde'], FALHA: ['Falha', 'vermelho'],
};
const ORIGEM: Record<string, string> = { CAMPANHA: 'Campanha', ATENDIMENTO: 'Atendimento', AUTOMATICA: 'Automática' };
interface Envio { id: string; criadaEm: string; atualizadaEm: string | null; empresa: string; destinatario: string; telefone: string; origem: string; prioridade: string; status: string; tentativas: number; custo: number; idExterno: string | null }
const pct = (a: number, b: number) => b > 0 ? `${((a / b) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—';
const hora = (iso?: string | null) => iso ? new Date(iso).toLocaleTimeString('pt-BR') : '—';
const duracao = (de: string, ate: string | null) => {
  if (!ate) return '—';
  const s = Math.max(0, (new Date(ate).getTime() - new Date(de).getTime()) / 1000);
  return s < 60 ? `${s.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s` : `${Math.round(s / 60)} min`;
};

export function FilaEnvio() {
  const fila = useCarregar(() => api<Fila>('/queue/status'));
  const envios = useCarregar(() => api<Envio[]>('/queue/recent?limit=30'));
  useEffect(() => {
    const id = setInterval(() => { fila.recarregar(); envios.recarregar(); }, 3000);
    return () => clearInterval(id);
  }, [fila.recarregar, envios.recarregar]);
  const ordEnvios = useOrdenacao(envios.dados, {
    hora: (e) => e.criadaEm,
    empresa: (e) => e.empresa,
    destinatario: (e) => e.telefone.endsWith('-group') ? 'Grupo' : `Contato •••• ${e.telefone.slice(-4)}`,
    origem: (e) => ORIGEM[e.origem] ?? e.origem,
    prioridade: (e) => e.prioridade === 'URGENTE' ? 'Urgente' : 'Normal',
    status: (e) => (STATUS_ENVIO[e.status] ?? [e.status])[0],
    tentativas: (e) => e.tentativas,
    tempo: (e) => e.atualizadaEm ? Math.max(0, new Date(e.atualizadaEm).getTime() - new Date(e.criadaEm).getTime()) : null,
    custo: (e) => e.custo,
    id: (e) => e.idExterno,
  });
  const ThE = ordEnvios.Th;
  const f = fila.dados;
  const s = f?.messagesByStatus ?? {};
  const v = (k: string) => s[k] ?? 0;
  const lidas = v('read'), entregues = v('delivered') + lidas, enviadas = v('sent') + entregues, total = enviadas + v('failed');
  return (
    <>
      <Topo titulo="Fila de envio" subtitulo="Urgentes primeiro, uma normal a cada três urgentes. Atualiza a cada 3 s.">
        <button className="botao" onClick={() => { fila.recarregar(); envios.recarregar(); }}><RefreshCw size={16} /> Atualizar</button>
      </Topo>
      <div className="pagina">
        <Aviso>{fila.erro ?? envios.erro}</Aviso>
        {f && (
          <>
            <div className="grade">
              <Indicador rotulo="Urgentes na fila" valor={f.pendingUrgent} />
              <Indicador rotulo="Normais na fila" valor={f.pendingNormal} />
              <Indicador rotulo="Enviadas (desde o início)" valor={f.sent} />
              <Indicador rotulo="Espera média" valor={`${(f.averageWaitMs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s`} />
              <Indicador rotulo="Falhas temporárias" valor={f.temporaryFailures} />
              <Indicador rotulo="Falhas definitivas (estornadas)" valor={f.definitiveFailures} />
              <Indicador rotulo="Taxa de entrega" valor={pct(entregues, total)} />
              <Indicador rotulo="Taxa de leitura" valor={pct(lidas, entregues)} />
            </div>
            <div className="cartao">
              <div className="cartao-topo"><h2>Mensagens por status</h2><small>{dataHora(f.generatedAt)}</small></div>
              <div className="cartao-corpo acoes">
                {Object.entries(STATUS_FILA).map(([k, [nome, cor]]) => <span key={k} className={`selo ${cor}`}>{nome}: {v(k)}</span>)}
              </div>
            </div>
          </>
        )}
        <div className="cartao">
          <div className="cartao-topo"><h2>Últimos envios</h2><small>30 mais recentes, de todas as empresas · contato mascarado (LGPD)</small></div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tabela">
              <thead><tr><ThE coluna="hora">Hora</ThE><ThE coluna="empresa">Empresa</ThE><ThE coluna="destinatario">Destinatário</ThE><ThE coluna="origem">Origem</ThE><ThE coluna="prioridade">Prioridade</ThE><ThE coluna="status">Status</ThE><ThE coluna="tentativas">Tentativas</ThE><ThE coluna="tempo">Tempo até o status</ThE><ThE coluna="custo">Custo</ThE><ThE coluna="id">ID no WhatsApp</ThE></tr></thead>
              <tbody>
                {envios.dados?.length === 0 && <tr><td colSpan={10} style={{ textAlign: 'center', color: 'var(--tinta-3)' }}>Nenhum envio ainda.</td></tr>}
                {ordEnvios.ordenados.map((e) => {
                  const [nome, cor] = STATUS_ENVIO[e.status] ?? [e.status, ''];
                  return (
                    <tr key={e.id}>
                      <td>{hora(e.criadaEm)}<br /><small style={{ color: 'var(--tinta-3)' }}>{new Date(e.criadaEm).toLocaleDateString('pt-BR')}</small></td>
                      <td>{e.empresa}</td>
                      <td>{e.telefone.endsWith('-group') ? 'Grupo' : `Contato •••• ${e.telefone.slice(-4)}`}</td>
                      <td>{ORIGEM[e.origem] ?? e.origem}</td>
                      <td><span className={`selo ${e.prioridade === 'URGENTE' ? 'vermelho' : ''}`}>{e.prioridade === 'URGENTE' ? 'Urgente' : 'Normal'}</span></td>
                      <td><span className={`selo ${cor}`}>{nome}</span></td>
                      <td style={{ textAlign: 'center' }}>{e.tentativas}</td>
                      <td>{duracao(e.criadaEm, e.atualizadaEm)}</td>
                      <td>{reais(e.custo)}</td>
                      <td><small style={{ fontFamily: 'monospace' }}>{e.idExterno ?? '—'}</small></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}

export function Administradores() {
  const admins = useCarregar(() => api<Administrador[]>('/admins'));
  const [f, setF] = useState({ name: '', login: '', password: '' });
  const { ordenados, Th } = useOrdenacao(admins.dados, { nome: (a) => a.name, login: (a) => a.login });
  const [erro, setErro] = useState<string | null>(null);

  const cadastrar = async () => {
    setErro(null);
    try {
      await api('/admins', { corpo: f });
      setF({ name: '', login: '', password: '' });
      admins.recarregar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  const remover = async (a: Administrador) => {
    if (!confirm(`Remover ${a.name}?`)) return;
    try {
      await api(`/admins/${a.id}`, { metodo: 'DELETE' });
      admins.recarregar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  return (
    <>
      <Topo titulo="Administradores" subtitulo="Quem gerencia clientes, créditos e o canal da plataforma." />
      <div className="pagina">
        <Aviso>{erro ?? admins.erro}</Aviso>
        <div className="cartao">
          <div className="cartao-topo"><h2>Novo administrador</h2></div>
          <div className="cartao-corpo linha-form" style={{ alignItems: 'end' }}>
            <Campo rotulo="Nome"><input className="entrada" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Campo>
            <Campo rotulo="Login"><input className="entrada" value={f.login} onChange={(e) => setF({ ...f, login: e.target.value })} /></Campo>
            <Campo rotulo="Senha (mín. 8)"><input className="entrada" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Campo>
            <button className="botao primario" onClick={cadastrar}><Plus size={16} /> Cadastrar</button>
          </div>
        </div>
        <div className="cartao tabela-rolagem">
          <table className="tabela">
            <thead><tr><Th coluna="nome">Nome</Th><Th coluna="login">Login</Th><th></th></tr></thead>
            <tbody>
              {ordenados.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td><td>{a.login}</td>
                  <td style={{ textAlign: 'right' }}><button className="botao icone pequeno perigo" aria-label="Remover" onClick={() => remover(a)}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

interface Equipe { owner: { email: string; phone: string; termsAcceptedAt: string } | null; operators: { id: string; name: string; email: string; active: boolean }[] }

function Equipe({ cliente, aoFechar }: { cliente: Cliente; aoFechar: () => void }) {
  const equipe = useCarregar(() => api<Equipe>(`/clients/${cliente.id}/team`));
  const e = equipe.dados;
  const { ordenados, Th } = useOrdenacao(e?.operators, { nome: (o) => o.name, login: (o) => o.email, situacao: (o) => o.active });
  return (
    <Modal titulo={`Equipe · ${cliente.name}`} aoFechar={aoFechar}>
      <div className="formulario">
        <Aviso>{equipe.erro}</Aviso>
        <div className="cartao" style={{ boxShadow: 'none' }}>
          <div className="cartao-corpo">
            <h2 style={{ marginBottom: 6 }}>Responsável</h2>
            {e?.owner ? (
              <p style={{ margin: 0 }}>{e.owner.email} · +55 {mascaraTelefone(e.owner.phone.replace(/^55/, ''))}<br />
                <small style={{ color: 'var(--tinta-3)' }}>Termos aceitos em {dataHora(e.owner.termsAcceptedAt)}</small></p>
            ) : <p style={{ margin: 0, color: 'var(--tinta-3)' }}>Workspace criada pelo backoffice, sem login por e-mail (acesso por CPF/CNPJ).</p>}
          </div>
        </div>
        <h2>Operadores ({e?.operators.length ?? 0})</h2>
        <div className="cartao" style={{ boxShadow: 'none' }}>
          <table className="tabela">
            <thead><tr><Th coluna="nome">Nome</Th><Th coluna="login">Login</Th><Th coluna="situacao">Situação</Th></tr></thead>
            <tbody>{ordenados.map((o) => (
              <tr key={o.id}><td>{o.name}</td><td>{o.email}</td><td>{o.active ? <span className="selo verde">Ativo</span> : <span className="selo">Desativado</span>}</td></tr>
            ))}</tbody>
          </table>
          {e?.operators.length === 0 && <div className="vazio">Sem operadores.</div>}
        </div>
      </div>
    </Modal>
  );
}

function PlanoDaWorkspace({ cliente, aoFechar, aoMudar }: { cliente: Cliente; aoFechar: () => void; aoMudar: () => void }) {
  const planos = useCarregar(() => api<Plano[]>('/plans'));
  const assinatura = useCarregar(() => api<DadosAssinatura>(`/clients/${cliente.id}/subscription`));
  const [escolhido, setEscolhido] = useState('');
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const atual = assinatura.dados?.plan;
  const assinar = async () => {
    setMsg(null);
    try {
      await api(`/clients/${cliente.id}/subscription`, { metodo: 'PUT', corpo: { planId: escolhido } });
      setMsg({ tipo: 'ok', texto: 'Plano vinculado e primeira mensalidade cobrada.' });
      assinatura.recarregar();
      aoMudar();
    } catch (e) {
      setMsg({ tipo: 'erro', texto: (e as Error).message });
    }
  };
  return (
    <Modal titulo={`Plano · ${cliente.name}`} aoFechar={aoFechar}>
      <div className="formulario">
        <div className="grade" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <Indicador rotulo="Plano atual" valor={atual?.name ?? 'Sem plano'} />
          <Indicador rotulo="Operadores ativos" valor={`${assinatura.dados?.activeOperators ?? 0}${atual ? ` de ${atual.includedOperators}` : ''}`} />
        </div>
        {assinatura.dados?.status === 'overdue' && <Aviso>Mensalidade em atraso.</Aviso>}
        <Campo rotulo="Novo plano" dica="A primeira mensalidade é cobrada na hora (do saldo no pré-pago ou somada ao consumo no pós-pago).">
          <select className="entrada" value={escolhido} onChange={(e) => setEscolhido(e.target.value)}>
            <option value="">Selecione</option>
            {planos.dados?.filter((p) => p.active).map((p) => (
              <option key={p.id} value={p.id}>{p.name} · {reais(p.monthlyFee)}/mês · {p.includedOperators} op. · {reais(p.normalPrice)}/{reais(p.urgentPrice)}</option>
            ))}
          </select>
        </Campo>
        {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Fechar</button>
          <button className="botao primario" onClick={assinar} disabled={!escolhido}>Vincular plano</button>
        </div>
      </div>
    </Modal>
  );
}

interface Instancia { dedicated: boolean; instanceId: string | null; tokenMasked: string | null; linkedAt: string | null; connected: boolean | null }

function InstanciaDaWorkspace({ cliente, aoFechar }: { cliente: Cliente; aoFechar: () => void }) {
  const atual = useCarregar(() => api<Instancia>(`/clients/${cliente.id}/whatsapp-instance`));
  const [instancia, setInstancia] = useState('');
  const [token, setToken] = useState('');
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const salvar = async () => {
    setMsg(null);
    try {
      atual.setDados(await api<Instancia>(`/clients/${cliente.id}/whatsapp-instance`, { metodo: 'PUT', corpo: { instanceId: instancia, token } }));
      setToken('');
      setMsg({ tipo: 'ok', texto: 'Instância vinculada. Agora o administrador da empresa conecta o número em Canal WhatsApp.' });
    } catch (e) {
      setMsg({ tipo: 'erro', texto: (e as Error).message });
    }
  };
  const desvincular = async () => {
    if (!confirm('Desvincular? A empresa passa a usar a instância padrão da plataforma.')) return;
    await api(`/clients/${cliente.id}/whatsapp-instance`, { metodo: 'DELETE' });
    atual.recarregar();
  };
  const a = atual.dados;
  useEffect(() => { if (a?.dedicated && a.instanceId) setInstancia(a.instanceId); }, [a?.instanceId]);
  return (
    <Modal titulo={`WhatsApp · ${cliente.name}`} aoFechar={aoFechar}>
      <div className="formulario">
        <div className="grade" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <Indicador rotulo="Instância" valor={a?.dedicated ? 'Própria' : 'Padrão da plataforma'} />
          <Indicador rotulo="Número" valor={a?.connected == null ? '—' : a.connected ? 'Conectado' : 'Desconectado'} />
        </div>
        {a?.dedicated && <small style={{ color: 'var(--tinta-3)' }}>Token {a.tokenMasked} · vinculada em {dataHora(a.linkedAt)}</small>}
        <Aviso tipo="info">O QR Code não é lido aqui: o administrador da empresa conecta o número em Canal WhatsApp, no painel dele.</Aviso>
        <Campo rotulo="ID da instância (Z-API)"><input className="entrada" value={instancia} onChange={(e) => setInstancia(e.target.value.trim())} /></Campo>
        <Campo rotulo="Token da instância"><input className="entrada" value={token} placeholder={a?.dedicated ? `${a.tokenMasked} (preencha só para trocar)` : ''} onChange={(e) => setToken(e.target.value.trim())} /></Campo>
        {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          {a?.dedicated && <button className="botao perigo" onClick={desvincular}>Desvincular</button>}
          <button className="botao" onClick={aoFechar}>Fechar</button>
          <button className="botao primario" onClick={salvar} disabled={!instancia || !token}>{a?.dedicated ? 'Trocar instância' : 'Vincular instância'}</button>
        </div>
      </div>
    </Modal>
  );
}
