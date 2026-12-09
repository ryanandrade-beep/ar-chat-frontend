import { useState } from 'react';
import { CalendarClock, Megaphone, Plus, Timer, X } from 'lucide-react';
import { api, dataHora, enviarArquivo, reais, type ArquivoEnviado } from '../api';
import type { Campanha, Destinatario, TipoMidia } from '../tipos';
import { Aviso, Campo, Etiqueta, Modal, Topo, useCarregar } from '../components/ui';
import { ConteudoMidia } from '../components/Midia';

const PAUSAS: [number, string][] = [[0, 'Sem pausa (o mais rápido)'], [5, '5 segundos'], [10, '10 segundos'], [30, '30 segundos'], [60, '1 minuto'], [300, '5 minutos'], [600, '10 minutos']];

const diaLocal = (iso: string) => new Date(iso).toLocaleDateString('sv-SE');
const textoPausa = (s: number) => (s >= 60 ? `${s / 60} min` : `${s} s`);

const acumulado = (m: Record<string, number>, s: string) => {
  const v = (k: string) => m[k] ?? 0;
  if (s === 'sent') return v('sent') + v('delivered') + v('read');
  if (s === 'delivered') return v('delivered') + v('read');
  return v(s);
};
const STATUS: [string, string][] = [['queued', 'Na fila'], ['sent', 'Enviadas'], ['delivered', 'Entregues'], ['read', 'Lidas'], ['failed', 'Falhas']];

export function Campanhas() {
  const campanhas = useCarregar(() => api<Campanha[]>('/campaigns'));
  const [nova, setNova] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [busca, setBusca] = useState('');
  const [etiquetaFiltro, setEtiquetaFiltro] = useState('');
  const etiquetasUsadas = [...new Set((campanhas.dados ?? []).map((c) => c.tag).filter((t): t is string => !!t))].sort();
  const filtradas = (campanhas.dados ?? []).filter((c) => {
    const dia = diaLocal(c.createdAt);
    return (!de || dia >= de) && (!ate || dia <= ate) && (!busca.trim() || c.name.toLowerCase().includes(busca.trim().toLowerCase()))
      && (!etiquetaFiltro || (etiquetaFiltro === '__sem' ? !c.tag : c.tag === etiquetaFiltro));
  });
  const filtrando = !!(de || ate || busca || etiquetaFiltro);

  return (
    <>
      <Topo titulo="Campanhas de marketing" subtitulo="A mesma mensagem para todos os contatos que aceitaram receber ofertas (LGPD).">
        <button className="botao primario" onClick={() => setNova(true)}><Plus size={16} /> Nova campanha</button>
      </Topo>
      <div className="pagina">
        <Aviso tipo="ok">{ok}</Aviso>
        <Aviso>{campanhas.erro}</Aviso>
        <div className="cartao cartao-corpo" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
          <div className="campo" style={{ width: 160 }}><label>De</label><input className="entrada" type="date" value={de} max={ate || undefined} onChange={(e) => { const x = e.target.value; setDe(x); if (x && ate && x > ate) setAte(x); }} /></div>
          <div className="campo" style={{ width: 160 }}><label>Até</label><input className="entrada" type="date" value={ate} min={de || undefined} onChange={(e) => { const x = e.target.value; setAte(x); if (x && de && x < de) setDe(x); }} /></div>
          <div className="campo" style={{ minWidth: 220, flex: 1 }}><label>Campanha</label><input className="entrada" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome da campanha" /></div>
          <div className="campo" style={{ minWidth: 180 }}>
            <label>Etiqueta</label>
            <select className="entrada" value={etiquetaFiltro} onChange={(e) => setEtiquetaFiltro(e.target.value)}>
              <option value="">Todas</option>
              {etiquetasUsadas.map((t) => <option key={t} value={t}>{t}</option>)}
              <option value="__sem">Sem etiqueta</option>
            </select>
          </div>
          {filtrando && <button className="botao" onClick={() => { setDe(''); setAte(''); setBusca(''); setEtiquetaFiltro(''); }}><X size={16} /> Limpar filtros</button>}
          <small style={{ color: 'var(--tinta-3)', alignSelf: 'center' }}>{filtradas.length} de {campanhas.dados?.length ?? 0} campanha(s)</small>
        </div>
        {campanhas.dados && campanhas.dados.length > 0 && filtradas.length === 0 && (
          <div className="cartao vazio"><p>Nenhuma campanha no filtro escolhido.</p></div>
        )}
        {campanhas.dados?.length === 0 && (
          <div className="cartao vazio"><Megaphone size={28} /><p>Nenhuma campanha ainda. Que tal divulgar as ofertas da semana?</p></div>
        )}
        <div className="grade" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
          {filtradas.map((c) => {
            const total = Object.values(c.messagesByStatus).reduce((a, b) => a + b, 0) || 1;
            const lidas = c.messagesByStatus.read ?? 0;
            const entregues = (c.messagesByStatus.delivered ?? 0) + lidas;
            return (
              <article key={c.id} className="cartao">
                <div className="cartao-topo">
                  <div>
                    <h2>{c.name}</h2>
                    <small style={{ color: 'var(--tinta-3)' }}>{dataHora(c.createdAt)} · {c.totalRecipients} destinatário(s)</small>
                  </div>
                  <span className={`selo ${c.priority === 'urgent' ? 'vermelho' : ''}`}>{c.priority === 'urgent' ? 'Urgente' : 'Normal'}</span>
                </div>
                <div className="cartao-corpo" style={{ display: 'grid', gap: 12 }}>
                  {c.media && <div className="bolha saida" style={{ maxWidth: '100%', alignSelf: 'stretch' }}><ConteudoMidia midia={c.media} />{c.content}</div>}
                  {!c.media && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{c.content}</p>}
                  <div style={{ height: 8, background: 'var(--campo)', borderRadius: 99, overflow: 'hidden', display: 'flex' }}>
                    <span style={{ width: `${(lidas / total) * 100}%`, background: '#1d8fe0' }} />
                    <span style={{ width: `${((entregues - lidas) / total) * 100}%`, background: 'var(--marca)' }} />
                  </div>
                  <div className="acoes" style={{ gap: 6 }}>
                    {STATUS.map(([s, n]) => <span key={s} className="selo">{n}: {acumulado(c.messagesByStatus, s)}</span>)}
                  </div>
                  <div className="acoes" style={{ gap: 6 }}>
                    {c.scheduledAt && <span className="selo amarelo"><CalendarClock size={13} /> {new Date(c.scheduledAt).getTime() > Date.now() ? 'Agendada para' : 'Iniciou em'} {dataHora(c.scheduledAt)}</span>}
                    {c.intervalSeconds > 0 && <span className="selo"><Timer size={13} /> Pausa de {textoPausa(c.intervalSeconds)} entre envios</span>}
                    {c.tag && <Etiqueta nome={c.tag} />}
                  </div>
                  <strong>Custo: {reais(c.totalCost)}</strong>
                </div>
              </article>
            );
          })}
        </div>
      </div>
      {nova && <NovaCampanha aoFechar={() => setNova(false)} aoCriar={(m) => { setNova(false); setOk(m); campanhas.recarregar(); }} />}
    </>
  );
}

function NovaCampanha({ aoFechar, aoCriar }: { aoFechar: () => void; aoCriar: (mensagem: string) => void }) {
  const contatos = useCarregar(() => api<Destinatario[]>('/recipients'));
  const [nome, setNome] = useState('');
  const [conteudo, setConteudo] = useState('');
  const [prioridade, setPrioridade] = useState<'normal' | 'urgent'>('normal');
  const [anexo, setAnexo] = useState<ArquivoEnviado | null>(null);
  const [subindo, setSubindo] = useState(false);
  const tipoMidia: '' | TipoMidia = anexo?.type ?? '';

  const escolher = async (f?: File) => {
    if (!f) return;
    setErro(null);
    setSubindo(true);
    try { setAnexo(await enviarArquivo(f)); } catch (e) { setErro((e as Error).message); } finally { setSubindo(false); }
  };
  const [todos, setTodos] = useState(true);
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [buscaContato, setBuscaContato] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [etiqueta, setEtiqueta] = useState('');
  const [agendar, setAgendar] = useState(false);
  const [quando, setQuando] = useState('');
  const [pausa, setPausa] = useState(0);

  const etiquetas = [...new Set((contatos.dados ?? []).flatMap((d) => d.tags ?? []))].sort();
  const aceitam = (contatos.dados ?? []).filter((d) => d.acceptsMarketing && (!etiqueta || (d.tags ?? []).includes(etiqueta)));
  const termo = buscaContato.trim().toLowerCase();
  const termoDigitos = termo.replace(/\D/g, '');
  const filtrados = aceitam.filter((d) => !termo || d.name.toLowerCase().includes(termo)
    || (termoDigitos !== '' && (d.phone ?? '').replace(/\D/g, '').includes(termoDigitos)));
  const quantidade = todos ? aceitam.length : escolhidos.length;
  const custo = quantidade * (prioridade === 'urgent' ? 0.5 : 0.25);
  const inicio = agendar && quando ? new Date(quando) : new Date();
  const duracaoSeg = Math.max(0, quantidade - 1) * pausa;
  const termino = new Date(inicio.getTime() + duracaoSeg * 1000);
  const agendamentoInvalido = agendar && (!quando || new Date(quando).getTime() < Date.now() - 60_000);

  const disparar = async () => {
    setErro(null);
    setEnviando(true);
    try {
      const r = await api<{ totalRecipients: number; totalCost: number; currentBalance: number; skippedWithoutWhatsapp?: string[] }>('/campaigns', {
        corpo: {
          name: nome, content: conteudo || undefined, priority: prioridade,
          media: anexo ? { type: anexo.type, url: anexo.url, fileName: anexo.fileName } : undefined,
          allOptedIn: todos, recipientIds: todos ? undefined : escolhidos, tag: etiqueta || undefined,
          scheduledAt: agendar && quando ? new Date(quando).toISOString() : undefined, intervalSeconds: pausa,
        },
      });
      aoCriar(`Campanha disparada para ${r.totalRecipients} contato(s): ${reais(r.totalCost)} cobrados. Disponível agora: ${reais(r.currentBalance)}.`
        + (r.skippedWithoutWhatsapp?.length ? ` Fora da campanha por não ter WhatsApp (sem cobrança): ${r.skippedWithoutWhatsapp.join(', ')}.` : ''));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal titulo="Nova campanha" aoFechar={aoFechar}>
      <div className="formulario">
        <Campo rotulo="Nome da campanha"><input className="entrada" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ofertas da semana" /></Campo>
        <div className="linha-form">
          <Campo rotulo="Arquivo (opcional)" dica="Imagem, vídeo, áudio ou documento do computador (até 16 MB).">
            {anexo ? (
              <div className="acoes" style={{ flexWrap: 'nowrap' }}>
                <span className="selo marca" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{anexo.fileName}</span>
                <button type="button" className="botao pequeno" onClick={() => setAnexo(null)}>Remover</button>
              </div>
            ) : (
              <label className="botao" style={{ justifyContent: 'flex-start' }}>
                {subindo ? 'Enviando…' : 'Escolher arquivo'}
                <input type="file" hidden accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                       onChange={(e) => escolher(e.target.files?.[0])} />
              </label>
            )}
          </Campo>
          <Campo rotulo="Prioridade" ajuda="Normal entra na fila comum. Urgente passa na frente de todas as mensagens normais e custa o dobro por mensagem.">
            <select className="entrada" value={prioridade} onChange={(e) => setPrioridade(e.target.value as 'normal' | 'urgent')}>
              <option value="normal">Normal · R$ 0,25</option><option value="urgent">Urgente · R$ 0,50</option>
            </select>
          </Campo>
        </div>
        {tipoMidia !== 'audio' && (
          <Campo rotulo={tipoMidia ? 'Legenda (opcional)' : 'Mensagem'}>
            <textarea className="entrada" value={conteudo} onChange={(e) => setConteudo(e.target.value)} placeholder="Picanha R$ 49,90 o kg só nesta semana!" />
          </Campo>
        )}
        <div className="linha-form">
          <Campo rotulo="Etiqueta do público" ajuda="Filtra o público: só recebem os contatos marcados com esta etiqueta. Sem etiqueta, vale para todos que aceitam ofertas." dica={etiquetas.length ? 'Envia só para contatos com esta etiqueta.' : 'Nenhum contato tem etiqueta ainda: cadastre em Contatos.'}>
            <select className="entrada" value={etiqueta} onChange={(e) => { setEtiqueta(e.target.value); setEscolhidos([]); }}>
              <option value="">Todas</option>
              {etiquetas.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Pausa entre envios" ajuda="Tempo de espera entre uma mensagem e a próxima. Disparar muitas mensagens de uma vez pode fazer o WhatsApp bloquear o número." dica="Reduz o risco de bloqueio do número em disparos grandes.">
            <select className="entrada" value={pausa} onChange={(e) => setPausa(Number(e.target.value))}>
              {PAUSAS.map(([s, n]) => <option key={s} value={s}>{n}</option>)}
            </select>
          </Campo>
        </div>
        <Campo rotulo="Quando enviar" ajuda="Agora: a campanha começa assim que você confirmar. Agendar: escolha a data e a hora; o valor é cobrado no momento do agendamento.">
          <div className="abas">
            <button type="button" className={`aba${!agendar ? ' ativa' : ''}`} onClick={() => setAgendar(false)}>Agora</button>
            <button type="button" className={`aba${agendar ? ' ativa' : ''}`} onClick={() => setAgendar(true)}>Agendar</button>
          </div>
        </Campo>
        {agendar && (
          <Campo rotulo="Data e hora do envio" dica="Fuso de Brasília. O sistema precisa estar ligado nesse horário.">
            <input className="entrada" type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} />
          </Campo>
        )}
        <Campo rotulo="Público" ajuda="Pela LGPD, só recebem campanha os contatos que aceitaram ofertas. Números sem WhatsApp ficam de fora e não são cobrados.">
          <div className="abas">
            <button type="button" className={`aba${todos ? ' ativa' : ''}`} onClick={() => setTodos(true)}>Todos que aceitam ofertas{etiqueta ? ` · ${etiqueta}` : ''} ({aceitam.length})</button>
            <button type="button" className={`aba${!todos ? ' ativa' : ''}`} onClick={() => setTodos(false)}>Escolher contatos</button>
          </div>
        </Campo>
        {!todos && (
          <input className="entrada" type="search" value={buscaContato} onChange={(e) => setBuscaContato(e.target.value)}
                 placeholder="Buscar por nome ou telefone" aria-label="Buscar contato por nome ou telefone" />
        )}
        {!todos && (
          <div className="cartao" style={{ maxHeight: 180, overflow: 'auto', boxShadow: 'none' }}>
            {filtrados.map((d) => (
              <label key={d.id} style={{ display: 'flex', gap: 8, padding: '8px 12px', borderBottom: '1px solid var(--linha)' }}>
                <input type="checkbox" checked={escolhidos.includes(d.id)}
                       onChange={(e) => setEscolhidos(e.target.checked ? [...escolhidos, d.id] : escolhidos.filter((x) => x !== d.id))} />
                {d.name} <small style={{ color: 'var(--tinta-3)' }}>{d.phone}</small>
              </label>
            ))}
            {aceitam.length === 0 && <div className="vazio">Nenhum contato aceita receber ofertas.</div>}
            {aceitam.length > 0 && filtrados.length === 0 && <div className="vazio">Nenhum contato encontrado para "{buscaContato}".</div>}
          </div>
        )}
        <Aviso tipo="info">
          {quantidade} mensagem(ns) · custo total {reais(custo)}. A campanha só é disparada se o saldo/limite cobrir tudo.
          {' '}{agendar && quando ? `Começa em ${inicio.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Começa agora'}
          {duracaoSeg > 0 ? ` e termina por volta de ${termino.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : '.'}
        </Aviso>
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={disparar} disabled={enviando || subindo || !nome || quantidade === 0 || agendamentoInvalido}>{enviando ? 'Enviando…' : agendar ? 'Agendar campanha' : 'Disparar campanha'}</button>
        </div>
      </div>
    </Modal>
  );
}
