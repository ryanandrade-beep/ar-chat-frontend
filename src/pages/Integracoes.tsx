import { useEffect, useState } from 'react';
import { Copy, KeyRound, RefreshCw, Send } from 'lucide-react';
import { api, dataHora } from '../api';
import { Aviso, Campo, Topo, useCarregar } from '../components/ui';
import { useOrdenacao } from '../components/Ordenacao';

interface EventoInfo { code: string; description: string }
interface Config { configured: boolean; url: string | null; secret: string | null; events: string[]; active: boolean; availableEvents: EventoInfo[] }
interface Envio {
  id: string; event: string; status: 'pendente' | 'enviado' | 'falhou'; attempts: number; httpStatus: number | null;
  response: string | null; createdAt: string; sentAt: string | null; nextAttemptAt: string | null; payload: string;
}

const SELO: Record<Envio['status'], string> = { pendente: 'amarelo', enviado: 'verde', falhou: 'vermelho' };
const NOME: Record<Envio['status'], string> = { pendente: 'Na fila', enviado: 'Entregue', falhou: 'Falhou' };

export function Integracoes() {
  const config = useCarregar(() => api<Config>('/integrations/webhook'));
  const envios = useCarregar(() => api<Envio[]>('/integrations/webhook/deliveries'));
  const [url, setUrl] = useState('');
  const [eventos, setEventos] = useState<string[]>([]);
  const [ativa, setAtiva] = useState(true);
  const [aviso, setAviso] = useState<{ tipo: 'erro' | 'ok' | 'info'; texto: string } | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const { ordenados, Th } = useOrdenacao(envios.dados, {
    quando: (e) => e.createdAt,
    evento: (e) => e.event,
    situacao: (e) => NOME[e.status],
    resposta: (e) => e.response,
  });

  useEffect(() => {
    const c = config.dados;
    if (c) { setUrl(c.url ?? ''); setEventos(c.events.length ? c.events : ['attendance.finished']); setAtiva(c.configured ? c.active : true); }
  }, [config.dados]);

  useEffect(() => {
    if (!(envios.dados ?? []).some((e) => e.status === 'pendente')) return;
    const t = setInterval(() => envios.recarregar(), 4000);
    return () => clearInterval(t);
  }, [envios.dados, envios.recarregar]);

  const executar = async (fn: () => Promise<void>) => {
    setAviso(null); setOcupado(true);
    try { await fn(); } catch (e) { setAviso({ tipo: 'erro', texto: (e as Error).message }); } finally { setOcupado(false); }
  };
  const alternar = (codigo: string) => setEventos((atual) => atual.includes(codigo) ? atual.filter((c) => c !== codigo) : [...atual, codigo]);
  const salvar = () => executar(async () => {
    await api('/integrations/webhook', { metodo: 'PUT', corpo: { url: url.trim(), events: eventos, active: ativa } });
    await config.recarregar();
    setAviso({ tipo: 'ok', texto: 'Integração salva.' });
  });
  const testar = () => executar(async () => {
    const r = await api<Envio>('/integrations/webhook/test', { metodo: 'POST' });
    await envios.recarregar();
    setAviso(r.status === 'enviado' ? { tipo: 'ok', texto: `Seu sistema respondeu: ${r.response ?? 'ok'}` }
      : { tipo: 'erro', texto: `O teste não chegou: ${r.response ?? 'sem resposta'}` });
  });
  const novoSegredo = () => {
    if (!window.confirm('Gerar um novo segredo? O atual deixa de valer e você precisa atualizar o seu sistema.')) return;
    return executar(async () => { await api('/integrations/webhook/secret', { metodo: 'POST' }); await config.recarregar(); setAviso({ tipo: 'ok', texto: 'Novo segredo gerado.' }); });
  };
  const copiar = async (texto: string) => {
    try { await navigator.clipboard.writeText(texto); setAviso({ tipo: 'ok', texto: 'Copiado.' }); } catch { setAviso({ tipo: 'info', texto: 'Não consegui copiar; selecione o texto.' }); }
  };
  const reenviar = (e: Envio) => executar(async () => { await api(`/integrations/webhook/deliveries/${e.id}/retry`, { metodo: 'POST' }); await envios.recarregar(); });

  const c = config.dados;
  return (
    <>
      <Topo titulo="Integrações" subtitulo="Receba no seu CRM ou sistema um aviso (webhook) quando algo acontecer no atendimento ou nas entregas." />
      <div className="pagina">
        {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
        <Aviso>{config.erro ?? envios.erro}</Aviso>
        <div className="cartao">
          <div className="cartao-topo"><h2>Webhook de saída</h2></div>
          <div className="formulario" style={{ padding: 16 }}>
            <Campo rotulo="URL que vai receber os avisos" dica="Precisa ser https e um endereço público. Enviamos um POST com JSON.">
              <input className="entrada" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} placeholder="https://seu-crm.com/webhooks/archat" />
            </Campo>
            <Campo rotulo="Eventos">
              <div style={{ display: 'grid', gap: 6 }}>
                {(c?.availableEvents ?? []).map((ev) => (
                  <label key={ev.code} style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
                    <input type="checkbox" checked={eventos.includes(ev.code)} onChange={() => alternar(ev.code)} />
                    <span><code>{ev.code}</code> <small style={{ color: 'var(--tinta-3)' }}>· {ev.description}</small></span>
                  </label>
                ))}
              </div>
            </Campo>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={ativa} onChange={(e) => setAtiva(e.target.checked)} /> Integração ativa</label>
            <div className="acoes">
              <button className="botao primario" disabled={ocupado || !url.trim() || eventos.length === 0} onClick={salvar}>Salvar</button>
              <button className="botao" disabled={ocupado || !c?.configured} onClick={testar} title={c?.configured ? undefined : 'Salve a URL antes de testar'}><Send size={15} /> Testar</button>
            </div>
          </div>
        </div>

        {c?.configured && (
          <div className="cartao">
            <div className="cartao-topo"><h2>Segredo de assinatura</h2></div>
            <div className="formulario" style={{ padding: 16 }}>
              <div className="acoes">
                <code style={{ overflowWrap: 'anywhere' }}>{c.secret}</code>
                <button className="botao pequeno" onClick={() => c.secret && copiar(c.secret)}><Copy size={14} /> Copiar</button>
                <button className="botao pequeno" disabled={ocupado} onClick={novoSegredo}><KeyRound size={14} /> Gerar novo</button>
              </div>
              <small style={{ color: 'var(--tinta-3)' }}>
                Cada envio leva os cabeçalhos <code>X-ArChat-Event</code>, <code>X-ArChat-Delivery</code>, <code>X-ArChat-Timestamp</code> e{' '}
                <code>X-ArChat-Signature</code> = <code>sha256=</code> + HMAC-SHA256 do texto <code>{'{timestamp}.{corpo}'}</code> com este segredo. Confira a assinatura no seu sistema antes de confiar no aviso.
              </small>
            </div>
          </div>
        )}

        <div className="cartao tabela-rolagem">
          <div className="cartao-topo">
            <h2>Últimos envios</h2>
            <button className="botao pequeno" onClick={() => envios.recarregar()}><RefreshCw size={14} /> Atualizar</button>
          </div>
          <table className="tabela">
            <thead><tr><Th coluna="quando">Quando</Th><Th coluna="evento">Evento</Th><Th coluna="situacao">Situação</Th><Th coluna="resposta">Resposta do seu sistema</Th><th></th></tr></thead>
            <tbody>
              {ordenados.map((e) => (
                <FragmentoEnvio key={e.id} e={e} aberto={aberto === e.id} aoAbrir={() => setAberto(aberto === e.id ? null : e.id)} aoReenviar={() => reenviar(e)} />
              ))}
              {!envios.carregando && (envios.dados ?? []).length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--tinta-3)' }}>Nenhum envio ainda.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function FragmentoEnvio({ e, aberto, aoAbrir, aoReenviar }: { e: Envio; aberto: boolean; aoAbrir: () => void; aoReenviar: () => void }) {
  let bonito = e.payload;
  try { bonito = JSON.stringify(JSON.parse(e.payload), null, 2); } catch { bonito = e.payload; }
  return (
    <>
      <tr>
        <td>{dataHora(e.createdAt)}</td>
        <td><code>{e.event}</code></td>
        <td>
          <span className={`selo ${SELO[e.status]}`}>{NOME[e.status]}</span>
          <br /><small style={{ color: 'var(--tinta-3)' }}>
            {e.attempts} tentativa(s){e.status === 'pendente' && e.nextAttemptAt ? ` · próxima ${dataHora(e.nextAttemptAt)}` : ''}
          </small>
        </td>
        <td style={{ maxWidth: 320, overflowWrap: 'anywhere' }}>{e.response ?? '—'}</td>
        <td>
          <div className="acoes" style={{ justifyContent: 'flex-end' }}>
            <button className="botao pequeno" onClick={aoAbrir}>{aberto ? 'Ocultar' : 'Ver JSON'}</button>
            {e.status !== 'enviado' && <button className="botao pequeno" onClick={aoReenviar}>Reenviar</button>}
          </div>
        </td>
      </tr>
      {aberto && <tr><td colSpan={5}><pre style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 12 }}>{bonito}</pre></td></tr>}
    </>
  );
}
