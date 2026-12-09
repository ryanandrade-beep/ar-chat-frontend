import { useEffect, useState } from 'react';
import { Bot, CircleCheck, CircleOff, Pencil, Plus, Users } from 'lucide-react';
import { api } from '../api';
import type { Departamento, Operador } from '../tipos';
import { Ajuda, Aviso, Campo, Etiqueta, Modal, Topo, useCarregar } from '../components/ui';
import { useOrdenacao } from '../components/Ordenacao';

interface Ura { active: boolean; welcomeMessage: string; questionMessage: string; maxAttempts: number; defaultDepartmentId: string | null; ignoreGroups: boolean; welcomeWithoutIvr: string; waitingMessage: string }

export function Departamentos() {
  const departamentos = useCarregar(() => api<Departamento[]>('/departments'));
  const operadores = useCarregar(() => api<Operador[]>('/operators'));
  const [edicao, setEdicao] = useState<Partial<Departamento> | null>(null);
  const [escolhendoOperadores, setEscolhendoOperadores] = useState<Departamento | null>(null);
  const [desativando, setDesativando] = useState<Departamento | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  const ativos = (departamentos.dados ?? []).filter((d) => d.active && d.inIvr !== false && !d.general);
  const gravar = async (d: Departamento, active: boolean, inIvr: boolean, texto: string) => {
    setAviso(null);
    try {
      await api(`/departments/${d.id}`, { metodo: 'PUT', corpo: { name: d.name, active, inIvr } });
      setAviso({ tipo: 'ok', texto });
      departamentos.recarregar();
    } catch (e) {
      setAviso({ tipo: 'erro', texto: (e as Error).message });
    }
  };
  const nomeDoOperador = (id: string) => operadores.dados?.find((o) => o.id === id)?.name ?? '?';
  const { ordenados, Th } = useOrdenacao(departamentos.dados, {
    opcao: (d) => ativos.some((a) => a.id === d.id) ? ativos.findIndex((a) => a.id === d.id) + 1 : null,
    departamento: (d) => d.name,
    operadores: (d) => (d.operatorIds ?? []).map(nomeDoOperador).join(', '),
    situacao: (d) => !d.active ? 'Desativado' : d.general || d.inIvr !== false ? 'Ativo' : 'Ativo · fora da URA',
  });
  return (
    <>
      <Topo titulo="Departamentos e URA" subtitulo="Setores de atendimento e o menu automático que encaminha o cliente final ao setor escolhido.">
        <button className="botao primario" onClick={() => setEdicao({ active: true })}><Plus size={16} /> Novo departamento</button>
      </Topo>
      <div className="pagina">
        <Aviso>{departamentos.erro}</Aviso>
        {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
        <div className="cartao tabela-rolagem">
          <div className="cartao-topo"><h2>Departamentos</h2><small style={{ color: 'var(--tinta-3)' }}>No menu da URA aparecem em ordem alfabética. O Geral é o padrão e não entra no menu.</small></div>
          <table className="tabela">
            <thead><tr><Th coluna="opcao">Opção</Th><Th coluna="departamento">Departamento</Th><Th coluna="operadores">Operadores</Th><Th coluna="situacao">Situação</Th><th></th></tr></thead>
            <tbody>
              {ordenados.map((d) => (
                <tr key={d.id}>
                  <td>{ativos.some((a) => a.id === d.id) ? ativos.findIndex((a) => a.id === d.id) + 1 : '—'}</td>
                  <td><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>{d.name}{d.general && <span className="selo azul">Padrão</span>}</span></td>
                  <td><div className="acoes" style={{ gap: 4 }}>
                    {(d.operatorIds ?? []).length === 0 ? <span style={{ color: 'var(--tinta-3)' }}>Nenhum</span>
                      : (d.operatorIds ?? []).map((id) => <Etiqueta key={id} nome={nomeDoOperador(id)} />)}
                  </div></td>
                  <td>{!d.active ? <span className="selo vermelho">Desativado</span>
                    : d.general || d.inIvr !== false ? <span className="selo verde">Ativo</span>
                    : <span className="selo">Ativo · fora da URA</span>}</td>
                  <td>
                    <div className="acoes" style={{ justifyContent: 'flex-end' }}>
                      <button className="botao pequeno" onClick={() => setEscolhendoOperadores(d)}><Users size={14} /> Operadores</button>
                      {!d.general && <button className="botao pequeno" onClick={() => setEdicao(d)}><Pencil size={14} /> Editar</button>}
                      {!d.general && (d.active
                        ? <button className="botao pequeno perigo" onClick={() => setDesativando(d)}><CircleOff size={14} /> Desativar</button>
                        : <button className="botao pequeno" onClick={() => gravar(d, true, true, `${d.name} reativado e de volta ao menu da URA.`)}><CircleCheck size={14} /> Reativar</button>)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {departamentos.dados?.length === 0 && <div className="vazio">Nenhum departamento. Ex.: Açougue, Padaria, Entregas, Financeiro.</div>}
        </div>
        <ConfigUra departamentos={ativos} geral={(departamentos.dados ?? []).find((d) => d.general)} />
      </div>
      {escolhendoOperadores && (
        <OperadoresDoDepartamento departamento={escolhendoOperadores} operadores={(operadores.dados ?? []).filter((o) => !o.owner && o.active)}
                                  aoFechar={() => setEscolhendoOperadores(null)}
                                  aoSalvar={() => { setEscolhendoOperadores(null); departamentos.recarregar(); }} />
      )}
      {desativando && (
        <Modal titulo={`Desativar ${desativando.name}`} aoFechar={() => setDesativando(null)}>
          <div className="formulario">
            <p style={{ margin: 0 }}>O que você quer fazer com este departamento?</p>
            {desativando.inIvr !== false && (
              <button className="botao" style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                      onClick={() => { gravar(desativando, true, false, `${desativando.name} saiu do menu da URA, mas continua recebendo transferências.`); setDesativando(null); }}>
                <span><strong>Tirar só do menu da URA</strong><br /><small style={{ color: 'var(--tinta-3)' }}>O cliente final não escolhe mais este setor, mas os operadores ainda podem transferir conversas para ele.</small></span>
              </button>
            )}
            <button className="botao perigo" style={{ justifyContent: 'flex-start', textAlign: 'left' }}
                    onClick={() => { gravar(desativando, false, desativando.inIvr !== false, `${desativando.name} desativado: sai da URA e não recebe transferências.`); setDesativando(null); }}>
              <span><strong>Desativar o departamento</strong><br /><small>Sai do menu da URA e não recebe mais transferências nem conversas.</small></span>
            </button>
            <div className="acoes" style={{ justifyContent: 'flex-end' }}><button className="botao" onClick={() => setDesativando(null)}>Cancelar</button></div>
          </div>
        </Modal>
      )}
      {edicao && <EditarDepartamento inicial={edicao} aoFechar={() => setEdicao(null)} aoSalvar={() => { setEdicao(null); departamentos.recarregar(); }} />}
    </>
  );
}

function EditarDepartamento({ inicial, aoFechar, aoSalvar }: { inicial: Partial<Departamento>; aoFechar: () => void; aoSalvar: () => void }) {
  const [d, setD] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const salvar = async () => {
    setErro(null);
    try {
      await api(d.id ? `/departments/${d.id}` : '/departments', { metodo: d.id ? 'PUT' : 'POST', corpo: { name: d.name, active: d.active, inIvr: d.inIvr !== false } });
      aoSalvar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  return (
    <Modal titulo={d.id ? 'Editar departamento' : 'Novo departamento'} aoFechar={aoFechar}>
      <div className="formulario">
        <Campo rotulo="Nome"><input className="entrada" value={d.name ?? ''} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Entregas" /></Campo>
        {d.id && <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={!!d.active} onChange={(e) => setD({ ...d, active: e.target.checked })} /> Ativo (recebe conversas e transferências)<Ajuda texto="Desativado, o departamento some da URA e não recebe conversas nem transferências." /></label>}
        <label style={{ display: 'flex', gap: 8, opacity: d.id && !d.active ? 0.5 : 1 }}>
          <input type="checkbox" disabled={!!d.id && !d.active} checked={d.inIvr !== false} onChange={(e) => setD({ ...d, inIvr: e.target.checked })} /> Incluir no menu da URA<Ajuda texto="Aparece como opção numerada no menu automático. Fora da URA, o setor continua recebendo transferências feitas pelos operadores." />
        </label>
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={salvar} disabled={!d.name}>Salvar</button>
        </div>
      </div>
    </Modal>
  );
}

function ConfigUra({ departamentos, geral }: { departamentos: Departamento[]; geral?: Departamento }) {
  const ura = useCarregar(() => api<Ura>('/ivr'));
  const [f, setF] = useState<Ura | null>(null);
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  useEffect(() => { if (ura.dados) setF(ura.dados); }, [ura.dados]);
  if (!f) return null;

  const salvar = async () => {
    setMsg(null);
    try {
      setF(await api<Ura>('/ivr', { metodo: 'PUT', corpo: f }));
      setMsg({ tipo: 'ok', texto: 'Configuração da URA salva.' });
    } catch (e) {
      setMsg({ tipo: 'erro', texto: (e as Error).message });
    }
  };
  const protocoloExemplo = 'LOJA2611270001';
  const preencher = (t: string) => (t ?? '').split('{nome}').join('Maria').split('{protocolo}').join(protocoloExemplo);
  const previa = f.active
    ? [preencher(f.welcomeMessage), [f.questionMessage, ...departamentos.map((d, i) => `${i + 1} - ${d.name}`)].join('\n')]
    : [preencher(f.welcomeWithoutIvr)].filter((t) => t.trim());
  const previaEspera = !f.active && f.waitingMessage?.trim() ? preencher(f.waitingMessage) : null;

  return (
    <div className="cartao">
      <div className="cartao-topo">
        <h2 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Bot size={18} /> URA · atendimento automático</h2>
        <label className={`selo ${f.active ? 'verde' : ''}`} style={{ cursor: 'pointer', gap: 6 }}>
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> {f.active ? 'Ativa' : 'Desligada'}
        </label>
      </div>
      <div className="cartao-corpo" style={{ display: 'grid', gap: 18, gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        <div className="formulario">
          {!f.active && (
            <>
              <p style={{ margin: 0, color: 'var(--tinta-3)' }}>Com a URA desligada, o cliente não escolhe departamento: a conversa cai direto na fila. Estas mensagens automáticas não são cobradas. Deixe em branco para não enviar.</p>
              <Campo rotulo="Mensagem de boas-vindas" dica="{nome} vira o nome do contato e {protocolo} o número do atendimento."
                     ajuda="Enviada uma única vez, na primeira mensagem do cliente em cada novo atendimento.">
                <textarea className="entrada" value={f.welcomeWithoutIvr ?? ''} maxLength={1000} onChange={(e) => setF({ ...f, welcomeWithoutIvr: e.target.value })} />
              </Campo>
              <Campo rotulo="Mensagem de espera" dica="{nome} e {protocolo} também funcionam aqui."
                     ajuda="Enviada a cada nova mensagem do cliente enquanto nenhum atendente respondeu. Para de ser enviada assim que o atendimento começa.">
                <textarea className="entrada" value={f.waitingMessage ?? ''} maxLength={1000} onChange={(e) => setF({ ...f, waitingMessage: e.target.value })} />
              </Campo>
            </>
          )}
          {f.active && <>
          <p style={{ margin: 0, color: 'var(--tinta-3)' }}>Quando um cliente final inicia um atendimento, a URA envia as boas-vindas e o menu. Ele responde com o número (ou o nome) do departamento. Mensagens da URA não são cobradas.</p>
          <Campo rotulo="Mensagem de boas-vindas" dica="{nome} vira o nome do contato e {protocolo} o número do atendimento.">
            <textarea className="entrada" value={f.welcomeMessage} onChange={(e) => setF({ ...f, welcomeMessage: e.target.value })} />
          </Campo>
          <Campo rotulo="Mensagem de pergunta" dica="As opções numeradas são acrescentadas automaticamente.">
            <textarea className="entrada" value={f.questionMessage} onChange={(e) => setF({ ...f, questionMessage: e.target.value })} />
          </Campo>
          <div className="linha-form">
            <Campo rotulo="Respostas inválidas aceitas" ajuda="Quantas vezes o cliente pode responder algo que não é uma opção do menu antes de ser encaminhado automaticamente.">
              <input className="entrada" type="number" min={1} max={10} value={f.maxAttempts} onChange={(e) => setF({ ...f, maxAttempts: Number(e.target.value) })} />
            </Campo>
            <Campo rotulo="Depois disso, encaminhar para" ajuda="Departamento que recebe o cliente quando ele erra a resposta o número de vezes definido ao lado.">
              <select className="entrada" value={f.defaultDepartmentId ?? ''} onChange={(e) => setF({ ...f, defaultDepartmentId: e.target.value || null })}>
                <option value="">Geral (padrão)</option>
                {[...(geral ? [geral] : []), ...departamentos].map((d) => <option key={d.id} value={d.id}>{d.name}{d.general ? ' (padrão)' : ''}</option>)}
              </select>
            </Campo>
          </div>
          </>}
          <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={f.ignoreGroups} onChange={(e) => setF({ ...f, ignoreGroups: e.target.checked })} /> Ignorar grupos (respostas automáticas só para contatos)<Ajuda texto="Marcado, mensagens de grupos do WhatsApp não recebem o menu da URA nem as mensagens de boas-vindas e de espera." /></label>
          {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
          <button className="botao primario" onClick={salvar} style={{ justifySelf: 'start' }}>Salvar configurações</button>
        </div>
        <div>
          <small style={{ color: 'var(--tinta-3)' }}>Prévia no WhatsApp</small>
          <div className="mensagens" style={{ background: 'var(--chat-fundo)', borderRadius: 12, padding: 14, marginTop: 6 }}>
            <div className="bolha">Boa tarde!</div>
            {previa.map((t, i) => <div key={i} className="bolha saida" style={{ whiteSpace: 'pre-wrap' }}>{t}<div className="rodape"><span className="selo" style={{ padding: '0 6px' }}>{f.active ? 'URA' : 'Automática'}</span></div></div>)}
            <div className="bolha">{f.active ? '2' : 'Quero saber o horário de vocês'}</div>
            {previaEspera && <div className="bolha saida" style={{ whiteSpace: 'pre-wrap' }}>{previaEspera}<div className="rodape"><span className="selo" style={{ padding: '0 6px' }}>Espera</span></div></div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function OperadoresDoDepartamento({ departamento, operadores, aoFechar, aoSalvar }: {
  departamento: Departamento; operadores: Operador[]; aoFechar: () => void; aoSalvar: () => void;
}) {
  const [marcados, setMarcados] = useState<string[]>(departamento.operatorIds ?? []);
  const [erro, setErro] = useState<string | null>(null);
  const salvar = async () => {
    setErro(null);
    try {
      await api(`/departments/${departamento.id}/operators`, { metodo: 'PUT', corpo: { operatorIds: marcados } });
      aoSalvar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  return (
    <Modal titulo={`Operadores · ${departamento.name}`} aoFechar={aoFechar}>
      <div className="formulario">
        {departamento.general && <Aviso tipo="info">O Geral é o departamento padrão: recebe todo atendimento que não escolheu outro setor. Escolha quem atende nele.</Aviso>}
        {operadores.length === 0 && <div className="vazio">Nenhum operador ativo. Cadastre em Operadores.</div>}
        <div style={{ display: 'grid', gap: 8 }}>
          {operadores.map((o) => (
            <label key={o.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="checkbox" checked={marcados.includes(o.id)}
                     onChange={(e) => setMarcados(e.target.checked ? [...marcados, o.id] : marcados.filter((x) => x !== o.id))} />
              {o.name} <small style={{ color: 'var(--tinta-3)' }}>{o.email}</small>
            </label>
          ))}
        </div>
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={salvar}>Salvar</button>
        </div>
      </div>
    </Modal>
  );
}
