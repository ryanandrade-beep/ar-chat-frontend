import { useState } from 'react';
import { Ban, CheckCheck, CreditCard, Pencil, Settings, Truck } from 'lucide-react';
import { api, dataHora, reais } from '../api';
import { Aviso, Campo, Indicador, Modal, Topo, useCarregar } from '../components/ui';
import { PAGAMENTOS } from '../components/FormEntrega';
import { useOrdenacao } from '../components/Ordenacao';

type Status = 'pending' | 'on_the_way' | 'delivered' | 'canceled';
interface Entrega {
  id: string; conversationId: string; customerName: string; phone: string; address: string; order: string;
  items: { productId: string | null; name: string; quantity: number; unitPrice: number }[]; value: number; paymentMethod: string;
  note: string | null; status: Status; origin: 'operador' | 'catalogo'; createdAt: string; dispatchedAt: string | null;
  deliveredAt: string | null; canceledAt: string | null; cancelReason: string | null; operatorName: string | null;
  departureNoticeSent: boolean | null; deliveryNoticeSent: boolean | null; nativeOrderLinked: boolean;
}
interface Acao { delivery: Entrega; noticeSent: boolean | null; nativeStatusUpdated: boolean }
interface Resumo { byStatus: Partial<Record<Status, number>>; averageMinutesToDeliver: number | null; longestOnTheRoadMinutes: number | null }
interface Config { notifyDeparture: boolean; departureMessage: string; notifyDelivered: boolean; deliveredMessage: string; pixKey: string | null; pixKeyType: string | null; pixName: string | null; acceptCard: boolean }

const NOMES: Record<Status, string> = { pending: 'Aguardando saída', on_the_way: 'A caminho', delivered: 'Entregue', canceled: 'Cancelada' };
const SELO: Record<Status, string> = { pending: 'amarelo', on_the_way: 'azul', delivered: 'verde', canceled: '' };
const minutos = (m: number | null | undefined) => m == null ? '—' : m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}min` : `${m} min`;

export function Entregas() {
  const [status, setStatus] = useState('');
  const [busca, setBusca] = useState('');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [aviso, setAviso] = useState<{ tipo: 'erro' | 'ok' | 'info'; texto: string } | null>(null);
  const [editando, setEditando] = useState<Entrega | null>(null);
  const [cancelando, setCancelando] = useState<Entrega | null>(null);
  const [configurando, setConfigurando] = useState(false);
  const consulta = new URLSearchParams();
  if (status) consulta.set('status', status);
  if (busca.trim()) consulta.set('search', busca.trim());
  if (de) consulta.set('from', de);
  if (ate) consulta.set('to', ate);
  const lista = useCarregar(() => api<Entrega[]>(`/deliveries?${consulta}`), [status, busca, de, ate]);
  const resumo = useCarregar(() => api<Resumo>('/deliveries/summary'));
  const { ordenados, Th } = useOrdenacao(lista.dados, {
    cliente: (e) => e.customerName,
    endereco: (e) => e.address,
    pedido: (e) => e.order,
    valor: (e) => e.value,
    situacao: (e) => NOMES[e.status],
  });
  const atualizar = async () => { await Promise.all([lista.recarregar(), resumo.recarregar()]); };

  const executar = async (fn: () => Promise<void>) => {
    setAviso(null);
    try { await fn(); await atualizar(); } catch (e) { setAviso({ tipo: 'erro', texto: (e as Error).message }); }
  };
  const mudar = (e: Entrega, acao: 'dispatch' | 'deliver') => executar(async () => {
    const r = await api<Acao>(`/deliveries/${e.id}/${acao}`, { metodo: 'POST' });
    const avisou = r.noticeSent === true ? (r.nativeStatusUpdated ? ' Cliente avisado pelo status do pedido no WhatsApp.' : ' Cliente avisado por mensagem.')
      : r.noticeSent === false ? ' Não foi possível avisar o cliente agora.' : ' Aviso automático desligado.';
    setAviso({ tipo: r.noticeSent === false ? 'info' : 'ok', texto: (acao === 'dispatch' ? 'Saída confirmada.' : 'Entrega confirmada.') + avisou });
  });
  const cobrar = (e: Entrega) => executar(async () => {
    await api(`/deliveries/${e.id}/charge`, { metodo: 'POST', corpo: {} });
    setAviso({ tipo: 'ok', texto: `Cobrança enviada para ${e.customerName}.` });
  });
  const contagem = (s: Status) => resumo.dados?.byStatus[s] ?? 0;

  return (
    <>
      <Topo titulo="Entregas" subtitulo="Pedidos registrados no encerramento do atendimento e os que chegam pelo carrinho do catálogo.">
        <button className="botao" onClick={() => setConfigurando(true)}><Settings size={16} /> Avisos e Pix</button>
      </Topo>
      <div className="pagina">
        {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
        <Aviso>{lista.erro ?? resumo.erro}</Aviso>
        <div className="grade">
          <Indicador rotulo="Aguardando saída" valor={contagem('pending')} />
          <Indicador rotulo="A caminho" valor={contagem('on_the_way')} />
          <Indicador rotulo="Entregues" valor={contagem('delivered')} />
          <Indicador rotulo="Tempo médio até entregar" valor={minutos(resumo.dados?.averageMinutesToDeliver)} />
          <Indicador rotulo="Mais tempo na rua" valor={minutos(resumo.dados?.longestOnTheRoadMinutes)} />
        </div>
        <div className="cartao">
          <div className="acoes" style={{ padding: 12, flexWrap: 'wrap' }}>
            <select className="entrada" style={{ width: 'auto' }} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Todos os status</option>
              {(Object.keys(NOMES) as Status[]).map((s) => <option key={s} value={s}>{NOMES[s]}</option>)}
            </select>
            <input className="entrada" style={{ width: 220 }} placeholder="Cliente, telefone, endereço ou pedido" value={busca} onChange={(e) => setBusca(e.target.value)} />
            <input className="entrada" style={{ width: 'auto' }} type="date" value={de} max={ate || undefined} onChange={(e) => { const x = e.target.value; setDe(x); if (x && ate && x > ate) setAte(x); }} aria-label="De" />
            <input className="entrada" style={{ width: 'auto' }} type="date" value={ate} min={de || undefined} onChange={(e) => { const x = e.target.value; setAte(x); if (x && de && x < de) setDe(x); }} aria-label="Até" />
          </div>
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead><tr><Th coluna="cliente">Cliente</Th><Th coluna="endereco">Endereço</Th><Th coluna="pedido">Pedido</Th><Th coluna="valor">Valor</Th><Th coluna="situacao">Situação</Th><th></th></tr></thead>
              <tbody>
                {ordenados.map((e) => (
                  <tr key={e.id}>
                    <td>{e.customerName}<br /><small style={{ color: 'var(--tinta-3)' }}>{e.phone}{e.operatorName ? ` · ${e.operatorName}` : ''}{e.origin === 'catalogo' ? ' · catálogo' : ''}</small></td>
                    <td>{e.address}{e.note && <><br /><small style={{ color: 'var(--tinta-3)' }}>{e.note}</small></>}</td>
                    <td>{e.order}</td>
                    <td>{reais(e.value)}<br /><small style={{ color: 'var(--tinta-3)' }}>{PAGAMENTOS[e.paymentMethod] ?? e.paymentMethod}</small></td>
                    <td>
                      <span className={`selo ${SELO[e.status]}`}>{NOMES[e.status]}</span>
                      <br /><small style={{ color: 'var(--tinta-3)' }}>
                        {e.status === 'canceled' ? `${dataHora(e.canceledAt)}${e.cancelReason ? ` · ${e.cancelReason}` : ''}`
                          : dataHora(e.deliveredAt ?? e.dispatchedAt ?? e.createdAt)}
                      </small>
                    </td>
                    <td>
                      <div className="acoes" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        {e.status === 'pending' && <button className="botao pequeno primario" onClick={() => mudar(e, 'dispatch')}><Truck size={14} /> Saiu</button>}
                        {e.status === 'on_the_way' && <button className="botao pequeno primario" onClick={() => mudar(e, 'deliver')}><CheckCheck size={14} /> Entregue</button>}
                        {(e.status === 'pending' || e.status === 'on_the_way') && (
                          <>
                            <button className="botao pequeno" title="Enviar cobrança com Pix" onClick={() => cobrar(e)}><CreditCard size={14} /></button>
                            <button className="botao pequeno" title="Editar endereço" onClick={() => setEditando(e)}><Pencil size={14} /></button>
                            <button className="botao pequeno" title="Cancelar" onClick={() => setCancelando(e)}><Ban size={14} /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!lista.carregando && (lista.dados ?? []).length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--tinta-3)' }}>Nenhuma entrega encontrada.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {editando && <EditarEntrega entrega={editando} aoFechar={() => setEditando(null)}
        aoSalvar={(address, note) => executar(async () => { await api(`/deliveries/${editando.id}`, { metodo: 'PUT', corpo: { address, note } }); setEditando(null); })} />}
      {cancelando && <CancelarEntrega entrega={cancelando} aoFechar={() => setCancelando(null)}
        aoConfirmar={(reason) => executar(async () => { await api(`/deliveries/${cancelando.id}/cancel`, { metodo: 'POST', corpo: { reason } }); setCancelando(null); })} />}
      {configurando && <Configuracao aoFechar={() => setConfigurando(false)} />}
    </>
  );
}

function EditarEntrega({ entrega, aoFechar, aoSalvar }: { entrega: Entrega; aoFechar: () => void; aoSalvar: (address: string, note: string) => void }) {
  const [endereco, setEndereco] = useState(entrega.address);
  const [obs, setObs] = useState(entrega.note ?? '');
  return (
    <Modal titulo="Editar entrega" aoFechar={aoFechar}>
      <div className="formulario">
        <Campo rotulo="Endereço"><input className="entrada" maxLength={300} value={endereco} onChange={(e) => setEndereco(e.target.value)} /></Campo>
        <Campo rotulo="Observação"><input className="entrada" maxLength={500} value={obs} onChange={(e) => setObs(e.target.value)} /></Campo>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" disabled={endereco.trim().length < 5} onClick={() => aoSalvar(endereco.trim(), obs.trim())}>Salvar</button>
        </div>
      </div>
    </Modal>
  );
}

function CancelarEntrega({ entrega, aoFechar, aoConfirmar }: { entrega: Entrega; aoFechar: () => void; aoConfirmar: (motivo: string) => void }) {
  const [motivo, setMotivo] = useState('');
  return (
    <Modal titulo="Cancelar entrega" aoFechar={aoFechar}>
      <div className="formulario">
        <p style={{ margin: 0 }}>Cancelar a entrega de <strong>{entrega.customerName}</strong>? O cliente não é avisado automaticamente.</p>
        <Campo rotulo="Motivo (opcional)"><input className="entrada" maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Voltar</button>
          <button className="botao perigo" onClick={() => aoConfirmar(motivo.trim())}>Cancelar entrega</button>
        </div>
      </div>
    </Modal>
  );
}

const TIPOS_PIX: Record<string, string> = { cpf: 'CPF', cnpj: 'CNPJ', phone: 'Telefone', email: 'E-mail', randomKey: 'Chave aleatória' };

function Configuracao({ aoFechar }: { aoFechar: () => void }) {
  const carga = useCarregar(() => api<Config>('/deliveries/settings'));
  const [form, setForm] = useState<Config | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const c = form ?? carga.dados;
  const mudar = (p: Partial<Config>) => c && setForm({ ...c, ...p });
  const salvar = async () => {
    if (!c) return;
    setSalvando(true);
    try {
      await api('/deliveries/settings', { metodo: 'PUT', corpo: { ...c, pixKey: c.pixKey || null, pixKeyType: c.pixKey ? c.pixKeyType : null, pixName: c.pixName || null } });
      aoFechar();
    } catch (e) { setErro((e as Error).message); } finally { setSalvando(false); }
  };
  return (
    <Modal titulo="Avisos e Pix das entregas" aoFechar={aoFechar}>
      <div className="formulario">
        <Aviso>{erro ?? carga.erro}</Aviso>
        {c && (
          <>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={c.notifyDeparture} onChange={(e) => mudar({ notifyDeparture: e.target.checked })} /> Avisar o cliente quando sair para entrega</label>
            <Campo rotulo="Mensagem de saída" dica="{nome} vira o nome do cliente."><textarea className="entrada" rows={2} maxLength={500} value={c.departureMessage} onChange={(e) => mudar({ departureMessage: e.target.value })} /></Campo>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={c.notifyDelivered} onChange={(e) => mudar({ notifyDelivered: e.target.checked })} /> Avisar o cliente quando for entregue</label>
            <Campo rotulo="Mensagem de entrega"><textarea className="entrada" rows={2} maxLength={500} value={c.deliveredMessage} onChange={(e) => mudar({ deliveredMessage: e.target.value })} /></Campo>
            <Campo rotulo="Chave Pix (cobrança pelo WhatsApp)">
              <div className="acoes">
                <select className="entrada" style={{ width: 'auto' }} value={c.pixKeyType ?? 'cpf'} onChange={(e) => mudar({ pixKeyType: e.target.value })}>
                  {Object.entries(TIPOS_PIX).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                </select>
                <input className="entrada" maxLength={140} value={c.pixKey ?? ''} onChange={(e) => mudar({ pixKey: e.target.value, pixKeyType: c.pixKeyType ?? 'cpf' })} placeholder="Deixe vazio para não oferecer Pix" />
              </div>
            </Campo>
            <Campo rotulo="Nome do recebedor"><input className="entrada" maxLength={80} value={c.pixName ?? ''} onChange={(e) => mudar({ pixName: e.target.value })} /></Campo>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={c.acceptCard} onChange={(e) => mudar({ acceptCard: e.target.checked })} /> Aceitar cartão na cobrança</label>
          </>
        )}
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" disabled={!c || salvando} onClick={salvar}>Salvar</button>
        </div>
      </div>
    </Modal>
  );
}
