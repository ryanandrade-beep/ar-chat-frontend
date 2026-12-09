import { CartaoPedido } from '../components/CartaoPedido';
import { FormEntrega, entregaVazia, problemaDaEntrega, type DadosEntrega } from '../components/FormEntrega';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, ArrowLeftRight, Check, CheckCheck, Clock, ContactRound, FileText, Film, Headphones, Image as ImagemIcone, LayoutDashboard, LogOut,
  MessagesSquare, Mic, MoreVertical, Paperclip, Pause, Play, Search, Send, Square, SquareCheckBig, StickyNote, TriangleAlert, UserMinus, UserPlus, Users, X,
} from 'lucide-react';
import { api, enviarArquivo, reais, type ArquivoEnviado } from '../api';
import { useSessao } from '../sessao';
import type { Canal, Conversa, Departamento, Destinatario, Mensagem, Operador, StatusAtendimento } from '../tipos';
import { Aviso, Campo, Modal, BotaoTema, SeloAtendimento, TemposDoAtendimento, iniciais, useCarregar } from '../components/ui';
import { digitos, mascaraTelefone } from '../mascaras';
import { ConteudoMidia } from '../components/Midia';

type Aba = 'chats' | 'waiting' | 'in_progress' | 'on_hold' | 'mine' | 'finished';
const ABAS: { id: Aba; nome: string }[] = [
  { id: 'chats', nome: 'Chats' }, { id: 'waiting', nome: 'Espera' }, { id: 'in_progress', nome: 'Andamento' },
  { id: 'mine', nome: 'Meus' },
];
const MAIS_ABAS: { id: Aba; nome: string }[] = [{ id: 'on_hold', nome: 'Pausados' }, { id: 'finished', nome: 'Finalizados' }];

const dataHoraCurta = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.toLocaleDateString('pt-BR')} - ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};

const esperaDesde = (iso?: string | null) => {
  if (!iso) return '';
  let s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  const d = Math.floor(s / 86400); s %= 86400;
  const h = Math.floor(s / 3600); s %= 3600;
  const m = Math.floor(s / 60);
  return [d && `${d}d`, h && `${h}h`, `${m}m`].filter(Boolean).join(' ');
};

const fotosCarregadas = new Map<string, { em: number; url: Promise<string | null> }>();
const VALIDADE_FOTO_MS = 5 * 60 * 1000;
function FotoDoContato({ conversaId, children }: { conversaId?: string; children: ReactNode }) {
  const [url, setUrl] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [rodada, setRodada] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setRodada((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!conversaId) return;
    let ativo = true;
    const guardada = fotosCarregadas.get(conversaId);
    if (!guardada || Date.now() - guardada.em > VALIDADE_FOTO_MS) {
      fotosCarregadas.set(conversaId, { em: Date.now(), url: api<{ url: string | null }>(`/conversations/${conversaId}/photo`).then((r) => r.url).catch(() => null) });
    }
    fotosCarregadas.get(conversaId)!.url.then((u) => { if (ativo) { setFalhou(false); setUrl(u); } });
    return () => { ativo = false; };
  }, [conversaId, rodada]);
  return (
    <span className="avatar" style={url && !falhou ? { padding: 0, overflow: 'hidden' } : undefined}>
      {url && !falhou ? <img src={url} alt="" onError={() => setFalhou(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : children}
    </span>
  );
}

export function Chat() {
  const { sessao, sair } = useSessao();
  const operador = sessao?.perfil === 'operator';
  const [aba, setAba] = useState<Aba>(operador ? 'mine' : 'chats');
  const [busca, setBusca] = useState('');
  const [setor, setSetor] = useState('');
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const conversas = useCarregar(() => api<Conversa[]>('/conversations'));
  const setores = useCarregar(() => api<Departamento[]>('/departments'));
  const canais = useCarregar(() => api<Canal[]>('/channels'));
  const conectado = canais.dados?.find((c) => c.id === 'whatsapp_web')?.connected;
  const [, tique] = useState(0);

  useEffect(() => {
    const lista = setInterval(conversas.recarregar, 4000);
    const canal = setInterval(canais.recarregar, 30000);
    const relogio = setInterval(() => tique((n) => n + 1), 30000);
    return () => { clearInterval(lista); clearInterval(canal); clearInterval(relogio); };
  }, [conversas.recarregar, canais.recarregar]);

  const todas = conversas.dados ?? [];
  const daAba = (c: Conversa, a: Aba) => a === 'chats' ? true
    : a === 'mine' ? c.operatorId === sessao?.operadorId && c.status !== 'finished' : c.status === a;
  const contagem = (a: Aba) => todas.filter((c) => daAba(c, a)).length;
  const lista = todas
    .filter((c) => daAba(c, aba))
    .filter((c) => !setor || c.departmentId === setor)
    .filter((c) => `${c.recipientName} ${c.recipientPhone}`.toLowerCase().includes(busca.toLowerCase()));
  const abas = ABAS;
  const [maisAberto, setMaisAberto] = useState(false);
  const abaExtra = MAIS_ABAS.find((a) => a.id === aba);

  return (
    <div className="chat-app">
      <header className="chat-cabecalho">
        <span className="marca-icone"><MessagesSquare size={18} /></span>
        <div className="titulo">A&amp;R Chat <span style={{ color: 'var(--tinta-3)' }}>/</span> <span style={{ color: 'var(--marca-escura)' }}>WhatsApp</span></div>
        <span className={`status-canal ${conectado ? 'on' : 'off'}`}>● {conectado ? 'Conectado' : 'Desconectado'}</span>
        <span className="espaco" />
        {sessao?.perfil === 'client' && <Link className="botao pequeno" to="/dashboard" title="Painel"><LayoutDashboard size={15} /><span className="rotulo-botao">Painel</span></Link>}
        {operador && <Link className="botao pequeno" to="/contatos" title="Contatos"><Users size={15} /><span className="rotulo-botao">Contatos</span></Link>}
        <span className="chip-usuario" style={{ cursor: 'default' }}>
          <span className="avatar">{iniciais(sessao?.nome ?? '')}</span>
          <strong style={{ fontSize: 13 }}>{sessao?.nome}</strong>
        </span>
        <BotaoTema />
        <button className="botao-redondo" onClick={sair} title="Sair" aria-label="Sair"><LogOut size={18} /></button>
      </header>
      <div className={`chat-corpo${selecionada ? ' com-conversa' : ''}`}>
        <section className="painel-conversas" aria-label="Conversas">
          <div className="topo-lista">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <select className="entrada" style={{ border: 0, background: 'none', fontWeight: 800, fontSize: 18, padding: 0, width: 'auto', height: 32 }}
                      value={setor} onChange={(e) => setSetor(e.target.value)} aria-label="Departamento">
                <option value="">Todos ({todas.filter((c) => daAba(c, aba)).length})</option>
                {setores.dados?.filter((d) => !operador || d.operatorIds?.includes(sessao?.operadorId ?? '')).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}{d.active ? '' : ' (inativo)'} ({todas.filter((c) => daAba(c, aba) && c.departmentId === d.id).length})
                  </option>
                ))}
              </select>
            </div>
            <label className="busca">
              <Search size={18} color="var(--tinta-3)" />
              <input placeholder="Buscar conversa por nome ou número" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </label>
            <div className="pilulas" role="tablist">
              {[...abas, ...(abaExtra ? [abaExtra] : [])].map((a) => (
                <button key={a.id} role="tab" aria-selected={aba === a.id} className={`pilula${aba === a.id ? ' ativa' : ''}`}
                        onClick={() => { setAba(a.id); setSelecionada(null); }}>
                  {a.nome}<small>({contagem(a.id)})</small>
                </button>
              ))}
              <span style={{ position: 'relative', marginLeft: 'auto' }}>
                <button className="botao-redondo" onClick={() => setMaisAberto(!maisAberto)} aria-label="Mais abas"><MoreVertical size={18} /></button>
                {maisAberto && (
                  <div className="menu-flutuante" style={{ right: 0, top: 42 }}>
                    {MAIS_ABAS.map((a) => (
                      <button key={a.id} onClick={() => { setAba(a.id); setSelecionada(null); setMaisAberto(false); }}>{a.nome} ({contagem(a.id)})</button>
                    ))}
                  </div>
                )}
              </span>
            </div>
          </div>
          <div className="lista-conversas">
            <Aviso>{conversas.erro}</Aviso>
            {!conversas.carregando && lista.length === 0 && <div className="vazio">Nenhuma conversa aqui.</div>}
            {lista.map((c) => (
              <button key={c.id} className={`item-conversa${selecionada === c.id ? ' ativa' : ''}`} onClick={() => setSelecionada(c.id)}>
                <FotoDoContato conversaId={c.id}>{c.recipientType === 'group' ? <Users size={20} /> : iniciais(c.recipientName)}</FotoDoContato>
                <span style={{ minWidth: 0 }}>
                  <span className="nome" style={{ display: 'block' }}>{c.recipientName}</span>
                  <span className="previa">{c.lastMessageContent || 'Sem mensagens'}</span>
                  <span className="etiquetas">
                    {c.departmentName && <span className="etiqueta">{c.departmentName}</span>}
                    {c.waitingIvr && <span className="selo azul" style={{ padding: '0 6px' }}>URA</span>}
                    {c.operatorName && <span style={{ color: 'var(--marca-escura)', display: 'inline-flex', gap: 3, alignItems: 'center' }}><Headphones size={13} /> {c.operatorName}</span>}
                    <TemposDoAtendimento ciclo={c.attendance} compacto />
                  </span>
                </span>
                <span className="lado">
                  <span>{dataHoraCurta(c.lastMessageTime)}</span>
                  {c.unreadCount > 0 && <span className="contador-nao-lidas">{c.unreadCount}</span>}
                  {c.status === 'waiting' && <span className="tempo-espera" title="Esperando resposta há"><Clock size={12} /> {esperaDesde(c.lastMessageTime)}</span>}
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="painel-chat">
          {selecionada ? <Conversacao key={selecionada} conversaId={selecionada} aoMudar={conversas.recarregar} aoFechar={() => setSelecionada(null)} />
            : (
              <div className="vazio-chat">
                <div>
                  <div className="logo-grande"><span><MessagesSquare size={52} /></span>A&amp;R Chat</div>
                  <p>Selecione um chat ao lado e continue<br />atendendo seus clientes</p>
                  {!conectado && canais.dados && <p style={{ color: 'var(--erro)', fontWeight: 500 }}>WhatsApp desconectado: o histórico continua disponível.</p>}
                </div>
              </div>
            )}
        </section>
      </div>
    </div>
  );
}

function IconeStatus({ m }: { m: Mensagem }) {
  if (m.status === 'failed') return <TriangleAlert size={14} color="var(--erro)" aria-label="Falhou" />;
  if (m.status === 'read') return <CheckCheck size={15} color="#1d8fe0" aria-label="Lida" />;
  if (m.status === 'delivered') return <CheckCheck size={15} aria-label="Entregue" />;
  if (m.status === 'sent') return <Check size={15} aria-label="Enviada" />;
  return <Clock size={13} aria-label="Na fila" />;
}

const STATUS_TEXTO: Record<string, string> = { queued: 'Na fila', processing: 'Enviando', sent: 'Enviada', delivered: 'Entregue', read: 'Lida', failed: 'Falhou' };

const ANEXOS: { tipo: ArquivoEnviado['type']; nome: string; aceita: string; icone: ReactNode }[] = [
  { tipo: 'image', nome: 'Imagem', aceita: 'image/*', icone: <ImagemIcone size={22} /> },
  { tipo: 'video', nome: 'Vídeo', aceita: 'video/*', icone: <Film size={22} /> },
  { tipo: 'audio', nome: 'Áudio', aceita: 'audio/*', icone: <Mic size={22} /> },
  { tipo: 'document', nome: 'Documento', aceita: '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.ppt,.pptx,.zip', icone: <FileText size={22} /> },
];

function Conversacao({ conversaId, aoMudar, aoFechar }: { conversaId: string; aoMudar: () => void; aoFechar: () => void }) {
  const { sessao } = useSessao();
  const conversa = useCarregar(() => api<Conversa>(`/conversations/${conversaId}`), [conversaId]);
  const mensagens = useCarregar(() => api<Mensagem[]>(`/conversations/${conversaId}/messages`), [conversaId]);
  const operadores = useCarregar(() => api<Operador[]>('/operators'));
  const setores = useCarregar(() => api<Departamento[]>('/departments'));
  const [texto, setTexto] = useState('');
  const [urgente, setUrgente] = useState(false);
  const [menuAnexo, setMenuAnexo] = useState(false);
  const [anexo, setAnexo] = useState<{ arquivo: ArquivoEnviado; previa: string } | null>(null);
  const [enviandoArquivo, setEnviandoArquivo] = useState(false);
  const [escolhendoContato, setEscolhendoContato] = useState(false);
  const [transferindo, setTransferindo] = useState(false);
  const [encerrando, setEncerrando] = useState(false);
  const [modoNota, setModoNota] = useState(false);
  const gravador = useRef<MediaRecorder | null>(null);
  const [gravandoDesde, setGravandoDesde] = useState<number | null>(null);
  const [, tiqueGravacao] = useState(0);
  useEffect(() => {
    if (!gravandoDesde) return;
    const id = setInterval(() => tiqueGravacao((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [gravandoDesde]);

  const gravar = async () => {
    setErro(null);
    try {
      const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
      const rec = new MediaRecorder(fluxo, tipo ? { mimeType: tipo } : undefined);
      const partes: Blob[] = [];
      rec.ondataavailable = (e) => partes.push(e.data);
      rec.onstop = () => {
        fluxo.getTracks().forEach((t) => t.stop());
        setGravandoDesde(null);
        const mime = (rec.mimeType || 'audio/webm').split(';')[0];
        const extensao = mime.includes('ogg') ? 'ogg' : 'webm';
        if (partes.length) aoEscolher(new File(partes, `audio-${Date.now()}.${extensao}`, { type: mime }));
      };
      rec.start();
      gravador.current = rec;
      setGravandoDesde(Date.now());
    } catch {
      setErro('Não foi possível usar o microfone: permita o acesso no navegador.');
    }
  };
  const pararGravacao = () => gravador.current?.state === 'recording' && gravador.current.stop();

  const enviarContato = async (nome: string, telefone: string) => {
    setErro(null);
    setEscolhendoContato(false);
    try {
      await api('/messages', { corpo: { conversationId: conversaId, priority: urgente ? 'urgent' : 'normal', contact: { name: nome, phone: telefone } } });
      await mensagens.recarregar();
      aoMudar();
      window.dispatchEvent(new Event('archat:saldo'));
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api(`/conversations/${conversaId}/read`, { metodo: 'POST' }).then(aoMudar).catch(() => {});
  }, [conversaId]);

  useEffect(() => {
    const id = setInterval(() => { mensagens.recarregar(); conversa.recarregar(); }, 3000);
    return () => clearInterval(id);
  }, [mensagens.recarregar, conversa.recarregar]);

  const total = mensagens.dados?.length ?? 0;

  useEffect(() => {
    fim.current?.scrollIntoView({ block: 'end' });
    const id = setTimeout(() => fim.current?.scrollIntoView({ block: 'end' }), 600);
    return () => clearTimeout(id);
  }, [total]);

  const executar = async (acao: () => Promise<unknown>) => {
    setErro(null);
    try {
      await acao();
      conversa.recarregar();
      aoMudar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const escolherArquivo = (aceita: string) => {
    setMenuAnexo(false);
    if (entrada.current) { entrada.current.accept = aceita; entrada.current.click(); }
  };

  const aoEscolher = async (arquivo?: File) => {
    if (!arquivo) return;
    setErro(null);
    if (arquivo.size > 16 * 1024 * 1024) { setErro('O arquivo deve ter no máximo 16 MB'); return; }
    setEnviandoArquivo(true);
    try {
      const enviado = await enviarArquivo(arquivo);
      setAnexo({ arquivo: enviado, previa: URL.createObjectURL(arquivo) });
      if (enviado.type === 'audio') setTexto('');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviandoArquivo(false);
      if (entrada.current) entrada.current.value = '';
    }
  };

  const enviar = async () => {
    if (!texto.trim() && !anexo) return;
    setErro(null);
    setEnviando(true);
    if (modoNota) {
      try {
        await api(`/conversations/${conversaId}/notes`, { corpo: { content: texto.trim() } });
        setTexto('');
        await mensagens.recarregar();
      } catch (e) {
        setErro((e as Error).message);
      } finally {
        setEnviando(false);
      }
      return;
    }
    try {
      await api('/messages', {
        corpo: {
          conversationId: conversaId, content: texto.trim() || undefined, priority: urgente ? 'urgent' : 'normal',
          media: anexo ? { type: anexo.arquivo.type, url: anexo.arquivo.url, fileName: anexo.arquivo.fileName } : undefined,
        },
      });
      setTexto('');
      setAnexo(null);
      await mensagens.recarregar();
      conversa.recarregar();
      aoMudar();
      window.dispatchEvent(new Event('archat:saldo'));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  const c = conversa.dados;
  const lista = mensagens.dados ?? [];
  const souResponsavel = !!c && !!sessao?.operadorId && c.operatorId === sessao.operadorId;
  const participo = !!c && !!sessao?.operadorId && c.participants.some((p) => p.id === sessao.operadorId);
  const nomeDe = (id: string | null) => (id ? operadores.dados?.find((o) => o.id === id)?.name ?? '' : '');
  let diaAnterior = '';

  return (
    <>
      <header className="chat-topo2">
        <button className="botao-redondo" onClick={aoFechar} aria-label="Voltar para a lista"><ArrowLeft size={18} /></button>
        <FotoDoContato conversaId={c?.id}>{c?.recipientType === 'group' ? <Users size={18} /> : iniciais(c?.recipientName ?? '')}</FotoDoContato>
        <div className="meio">
          <strong>{c?.recipientName}</strong>
          <div className="cabecalho-conversa-info">
            <span>{c?.recipientPhone}</span>
            {c && <SeloAtendimento status={c.status as StatusAtendimento} />}
            {c && <TemposDoAtendimento ciclo={c.attendance} />}
            {c?.departmentName && <span className="etiqueta">{c.departmentName}</span>}
            {c?.waitingIvr && <span className="selo azul" style={{ padding: '0 6px' }}>Na URA</span>}
            <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center', color: c?.operatorName ? 'var(--marca-escura)' : undefined }}>
              <Headphones size={12} /> {c?.operatorName ? (c.operatorId === sessao?.operadorId ? 'Com você' : `Com ${c.operatorName}`) : 'Sem responsável'}
            </span>
            {c && c.participants.length > 0 && (
              <span className="participantes" title={'Participando: ' + c.participants.map((p) => p.name).join(', ')}>
                {c.participants.map((p) => <span key={p.id} className="avatar">{iniciais(p.name)}</span>)}
              </span>
            )}
          </div>
        </div>
        <div className="acoes-conversa">
          {c && sessao?.operadorId && !c.operatorId && (
            <button className="botao pequeno primario" title="Assumir" onClick={() => executar(() => api(`/conversations/${conversaId}/assign`, { corpo: { operatorId: sessao?.operadorId } }))}>
              <Headphones size={14} /><span className="rotulo-botao">Assumir</span></button>
          )}
          {c && c.operatorId && !souResponsavel && !participo && (
            <button className="botao pequeno" title="Participar do atendimento" onClick={() => executar(() => api(`/conversations/${conversaId}/join`, { metodo: 'POST' }))}>
              <UserPlus size={14} /><span className="rotulo-botao">Participar</span></button>
          )}
          {c && participo && (
            <button className="botao pequeno" title="Sair do atendimento" onClick={() => executar(() => api(`/conversations/${conversaId}/leave`, { metodo: 'POST' }))}>
              <UserMinus size={14} /><span className="rotulo-botao">Sair</span></button>
          )}
          {c && c.status !== 'finished' && (
            <button className="botao pequeno" title="Transferir" onClick={() => setTransferindo(true)}><ArrowLeftRight size={14} /><span className="rotulo-botao">Transferir</span></button>
          )}
          {c?.status === 'in_progress' && <button className="botao pequeno" title="Pausar" onClick={() => executar(() => api(`/conversations/${conversaId}/hold`, { metodo: 'POST' }))}><Pause size={14} /><span className="rotulo-botao">Pausar</span></button>}
          {c?.status === 'on_hold' && <button className="botao pequeno" title="Retomar" onClick={() => executar(() => api(`/conversations/${conversaId}/resume`, { metodo: 'POST' }))}><Play size={14} /><span className="rotulo-botao">Retomar</span></button>}
          {c && c.status !== 'finished' && <button className="botao pequeno" title="Finalizar" onClick={() => setEncerrando(true)}><SquareCheckBig size={14} /><span className="rotulo-botao">Finalizar</span></button>}
        </div>
      </header>
      <div className="chat-mensagens">
        {lista.map((m) => {
          const saida = m.sentBy.type === 'client';
          const dia = new Date(m.timestamp).toLocaleDateString('pt-BR');
          const separador = dia !== diaAnterior ? <div className="separador-dia">{dia}</div> : null;
          diaAnterior = dia;
          return (
            <div key={m.id} style={{ display: 'contents' }}>
              {separador}
              {(m.internal || (saida && m.operatorId && !m.automatic)) && (
                <div className={`autor-bolha${m.internal ? ' nota' : ' saida'}`}>
                  {m.internal ? '🔒 Nota interna · ' : ''}{m.operatorId === sessao?.operadorId ? 'Você' : nomeDe(m.operatorId)}
                </div>
              )}
              <div className={`bolha${saida ? ' saida' : ''}${m.automatic ? ' ura' : ''}${m.internal ? ' nota' : ''}`} style={{ alignSelf: saida ? 'flex-end' : 'flex-start' }}>
                {m.contact && (
                  <div className="cartao-contato">
                    <span className="avatar">{iniciais(m.contact.name)}</span>
                    <span><strong>{m.contact.name}</strong><br /><small>{m.contact.phone.length > 11 ? `+${m.contact.phone.slice(0, 2)} ${mascaraTelefone(m.contact.phone.slice(2))}` : mascaraTelefone(m.contact.phone)}</small></span>
                  </div>
                )}
                {m.media && <ConteudoMidia midia={m.media} />}
                {m.order ? <CartaoPedido pedido={m.order} /> : m.content && <div>{m.content}</div>}
              </div>
              <div className={`meta-bolha${saida ? ' saida' : ''}`} style={m.internal ? { alignSelf: 'center' } : undefined}>
                {m.automatic && <span className="selo azul" style={{ padding: '0 6px' }}>URA</span>}
                {m.campaignId && <span className="selo" style={{ padding: '0 6px' }}>Campanha</span>}
                {saida && m.priority === 'urgent' && <span className="selo vermelho" style={{ padding: '0 6px' }}>Urgente</span>}
                {saida && !m.automatic && !m.internal && <span>{STATUS_TEXTO[m.status]} · {reais(m.cost)}</span>}
                <span>{dataHoraCurta(m.timestamp)}</span>
                {saida && !m.internal && <IconeStatus m={m} />}
              </div>
            </div>
          );
        })}
        <div ref={fim} />
      </div>
      <footer className={`compositor2${modoNota ? ' modo-nota' : ''}`}>
        <Aviso>{erro}</Aviso>
        <div className="alternar-modo" role="tablist" aria-label="Tipo de mensagem">
          <button role="tab" aria-selected={!modoNota} className={!modoNota ? 'ativo' : ''} onClick={() => setModoNota(false)}>Mensagem</button>
          <button role="tab" aria-selected={modoNota} className={modoNota ? 'ativo nota' : ''} onClick={() => { setModoNota(true); setAnexo(null); setMenuAnexo(false); }}>
            <StickyNote size={13} style={{ verticalAlign: -2 }} /> Nota interna</button>
        </div>
        {menuAnexo && (
          <div className="menu-anexo">
            <button onClick={() => { setMenuAnexo(false); setEscolhendoContato(true); }} aria-label="Contato">
              <span className="circulo"><ContactRound size={22} /></span><span className="rotulo">Contato</span>
            </button>
            {ANEXOS.map((a) => (
              <button key={a.tipo} onClick={() => escolherArquivo(a.aceita)} aria-label={a.nome}>
                <span className="circulo">{a.icone}</span><span className="rotulo">{a.nome}</span>
              </button>
            ))}
          </div>
        )}
        <input ref={entrada} type="file" hidden onChange={(e) => aoEscolher(e.target.files?.[0])} />
        {enviandoArquivo && <div className="previa-anexo">Enviando arquivo…</div>}
        {anexo && (
          <div className="previa-anexo">
            {anexo.arquivo.type === 'image' && <img src={anexo.previa} alt="" />}
            {anexo.arquivo.type === 'video' && <video src={anexo.previa} />}
            {anexo.arquivo.type === 'audio' && <audio src={anexo.previa} controls />}
            {anexo.arquivo.type === 'document' && <FileText size={40} />}
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{anexo.arquivo.fileName}</strong>
              <small style={{ color: 'var(--tinta-3)' }}>{(anexo.arquivo.size / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} KB · enviado pela Z-API</small>
            </span>
            <button className="botao-redondo" onClick={() => setAnexo(null)} aria-label="Remover anexo"><X size={18} /></button>
          </div>
        )}
        <div className="caixa">
          {!modoNota && <button className="botao-redondo" onClick={() => setMenuAnexo(!menuAnexo)} title="Anexar arquivo do computador" aria-label="Anexar"
                  style={menuAnexo ? { background: 'var(--marca-suave)', color: 'var(--marca-escura)' } : undefined}>
            {menuAnexo ? <X size={20} /> : <Paperclip size={20} />}
          </button>}
          {gravandoDesde ? (
            <div className="gravando"><span className="ponto" /> Gravando {Math.floor((Date.now() - gravandoDesde) / 1000)}s
              <button className="botao pequeno" onClick={pararGravacao}><Square size={14} /> Parar</button></div>
          ) : (
          <textarea rows={1} value={texto} disabled={anexo?.arquivo.type === 'audio'}
                    placeholder={modoNota ? 'Nota para a equipe (o cliente não vê)' : anexo?.arquivo.type === 'audio' ? 'Áudio não leva legenda' : anexo ? 'Legenda (opcional)' : 'Digite uma mensagem'}
                    onChange={(e) => setTexto(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } }} />
          )}
          {!modoNota && <button type="button" className={`prioridade${urgente ? ' urgente' : ''}`} onClick={() => setUrgente(!urgente)}
                  title="Prioridade da mensagem (o preço segue o seu plano)">
            {urgente ? 'Urgente' : 'Normal'}
          </button>}
          {!texto.trim() && !anexo && !gravandoDesde && !modoNota ? (
            <button className="botao-redondo enviar" onClick={gravar} disabled={enviandoArquivo} aria-label="Gravar áudio" title="Gravar áudio">
              <Mic size={20} />
            </button>
          ) : (
            <button className="botao-redondo enviar" onClick={enviar} disabled={enviando || enviandoArquivo || !!gravandoDesde || (!texto.trim() && !anexo)} aria-label="Enviar">
              <Send size={20} />
            </button>
          )}
        </div>
      </footer>
      {transferindo && c && (
        <Transferir conversa={c} operadores={(operadores.dados ?? []).filter((o) => o.active)} departamentos={(setores.dados ?? []).filter((d) => d.active)}
                    meuId={sessao?.operadorId} aoFechar={() => setTransferindo(false)}
                    aoTransferir={(corpo) => executar(async () => {
                      await api(`/conversations/${conversaId}/transfer`, { corpo });
                      setTransferindo(false);
                      await mensagens.recarregar();
                    })} />
      )}
      {encerrando && c && (
        <EncerrarAtendimento conversa={c} aoFechar={() => setEncerrando(false)}
                             aoConfirmar={(corpo) => executar(async () => {
                               await api(`/conversations/${conversaId}/finish`, { corpo });
                               setEncerrando(false);
                               await mensagens.recarregar();
                             })} />
      )}
      {escolhendoContato && <EscolherContato aoFechar={() => setEscolhendoContato(false)} aoEscolher={enviarContato} />}
    </>
  );
}

function EscolherContato({ aoFechar, aoEscolher }: { aoFechar: () => void; aoEscolher: (nome: string, telefone: string) => void }) {
  const contatos = useCarregar(() => api<Destinatario[]>('/recipients'));
  const [busca, setBusca] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const lista = (contatos.dados ?? []).filter((c) => c.type === 'contact' && `${c.name} ${c.phone}`.toLowerCase().includes(busca.toLowerCase()));
  return (
    <Modal titulo="Enviar contato" aoFechar={aoFechar}>
      <div className="formulario">
        <input className="entrada" placeholder="Buscar nos contatos" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="cartao" style={{ boxShadow: 'none', maxHeight: 220, overflow: 'auto' }}>
          {lista.map((c) => (
            <button key={c.id} className="item-conversa" style={{ gridTemplateColumns: '40px 1fr' }} onClick={() => aoEscolher(c.name, c.phone)}>
              <span className="avatar" style={{ width: 40, height: 40 }}>{iniciais(c.name)}</span>
              <span><strong>{c.name}</strong><br /><small style={{ color: 'var(--tinta-3)' }}>{c.phone}</small></span>
            </button>
          ))}
          {lista.length === 0 && <div className="vazio">Nenhum contato encontrado.</div>}
        </div>
        <small style={{ color: 'var(--tinta-3)' }}>Ou digite outro contato:</small>
        <div className="linha-form">
          <Campo rotulo="Nome"><input className="entrada" value={nome} onChange={(e) => setNome(e.target.value)} /></Campo>
          <Campo rotulo="Telefone com DDD"><input className="entrada" value={telefone} inputMode="numeric" placeholder="(44) 99999-0000"
                 onChange={(e) => setTelefone(mascaraTelefone(e.target.value))} /></Campo>
        </div>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" disabled={!nome || digitos(telefone).length < 10} onClick={() => aoEscolher(nome, '55' + digitos(telefone))}>Enviar contato</button>
        </div>
      </div>
    </Modal>
  );
}

function EncerrarAtendimento({ conversa, aoFechar, aoConfirmar }: {
  conversa: Conversa; aoFechar: () => void; aoConfirmar: (corpo: { destination: 'close' | 'general'; note: string; delivery?: DadosEntrega }) => Promise<void>;
}) {
  const [destino, setDestino] = useState<'close' | 'general'>('close');
  const [obs, setObs] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [comEntrega, setComEntrega] = useState(false);
  const [entrega, setEntrega] = useState<DadosEntrega>(entregaVazia());
  const problema = comEntrega && destino === 'close' ? problemaDaEntrega(entrega) : null;
  const opcoes: { id: 'close' | 'general'; titulo: string; texto: string }[] = [
    { id: 'close', titulo: conversa.departmentName ? `Encerrar em ${conversa.departmentName}` : 'Encerrar atendimento', texto: 'Finaliza o atendimento. Se o cliente escrever de novo, abre um atendimento novo.' },
    { id: 'general', titulo: 'Enviar para o geral', texto: 'Devolve a conversa para a fila geral, sem departamento e sem responsável, para outro atendente assumir.' },
  ];
  return (
    <Modal titulo="Encerrar atendimento" aoFechar={aoFechar}>
      <div className="formulario">
        <div style={{ display: 'grid', gap: 8 }}>
          {opcoes.map((o) => (
            <label key={o.id} className="cartao" style={{ display: 'flex', gap: 10, padding: 12, cursor: 'pointer', boxShadow: 'none',
                   borderColor: destino === o.id ? 'var(--marca)' : undefined, borderWidth: destino === o.id ? 2 : undefined }}>
              <input type="radio" name="destino" checked={destino === o.id} onChange={() => setDestino(o.id)} />
              <span style={{ display: 'grid', gap: 2 }}><strong>{o.titulo}</strong><small style={{ color: 'var(--tinta-3)' }}>{o.texto}</small></span>
            </label>
          ))}
        </div>
        {destino === 'close' && (
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
            <input type="checkbox" checked={comEntrega} onChange={(e) => setComEntrega(e.target.checked)} />
            <strong>Gerar entrega</strong><small style={{ color: 'var(--tinta-3)' }}>O responsável confirma a saída e o cliente é avisado.</small>
          </label>
        )}
        {comEntrega && destino === 'close' && <FormEntrega dados={entrega} aoMudar={setEntrega} />}
        <Campo rotulo="Observação (opcional)" dica={`${obs.length}/500 · Fica no histórico do atendimento como nota interna.`}>
          <textarea className="entrada" rows={3} maxLength={500} value={obs} onChange={(e) => setObs(e.target.value)}
                    placeholder={destino === 'general' ? 'Ex.: cliente quer falar do financeiro' : 'Ex.: pedido entregue, cliente satisfeito'} />
        </Campo>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" disabled={enviando || !!problema} title={problema ?? undefined} onClick={async () => { setEnviando(true); try { await aoConfirmar({ destination: destino, note: obs.trim(), delivery: comEntrega && destino === 'close' ? { ...entrega, address: entrega.address.trim(), order: entrega.order.trim(), note: entrega.note.trim() } : undefined }); } finally { setEnviando(false); } }}>
            {destino === 'general' ? 'Enviar para o geral' : 'Encerrar atendimento'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Transferir({ conversa, operadores, departamentos, meuId, aoFechar, aoTransferir }: {
  conversa: Conversa; operadores: Operador[]; departamentos: Departamento[]; meuId?: string;
  aoFechar: () => void; aoTransferir: (corpo: { operatorId: string | null; departmentId: string | null; note: string }) => void;
}) {
  const [operador, setOperador] = useState('');
  const [departamento, setDepartamento] = useState(conversa.departmentId ?? '');
  const [recado, setRecado] = useState('');
  const mudouDepartamento = departamento && departamento !== conversa.departmentId;
  return (
    <Modal titulo="Transferir atendimento" aoFechar={aoFechar}>
      <div className="formulario">
        <p style={{ margin: 0, color: 'var(--tinta-3)' }}>
          {conversa.recipientName} está {conversa.operatorName ? `com ${conversa.operatorName}` : 'sem responsável'}
          {conversa.departmentName ? ` no departamento ${conversa.departmentName}` : ''}.
        </p>
        {departamentos.length > 0 && (
          <Campo rotulo="Departamento">
            <select className="entrada" value={departamento} onChange={(e) => setDepartamento(e.target.value)}>
              <option value="">Manter como está</option>
              {departamentos.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Campo>
        )}
        <Campo rotulo="Operador" dica="Ele passa a ser o responsável; quem transferiu pode continuar como participante.">
          <div className="cartao" style={{ boxShadow: 'none', maxHeight: 220, overflow: 'auto' }}>
            {operadores.filter((o) => o.id !== conversa.operatorId).map((o) => (
              <label key={o.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 12px', borderBottom: '1px solid var(--linha)', cursor: 'pointer' }}>
                <input type="radio" name="operador" checked={operador === o.id} onChange={() => setOperador(o.id)} />
                <span className="avatar" style={{ width: 30, height: 30, fontSize: 11 }}>{iniciais(o.name)}</span>
                <span>{o.name}{o.id === meuId ? ' (você)' : ''}{o.owner ? ' · responsável pela conta' : ''}</span>
              </label>
            ))}
            <label style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 12px', cursor: 'pointer' }}>
              <input type="radio" name="operador" checked={operador === ''} onChange={() => setOperador('')} /> Só mudar o departamento
            </label>
          </div>
        </Campo>
        <Campo rotulo="Recado para quem recebe (nota interna)">
          <textarea className="entrada" value={recado} onChange={(e) => setRecado(e.target.value)} placeholder="Ex.: cliente quer agendar entrega para amanhã" />
        </Campo>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" disabled={!operador && !mudouDepartamento}
                  onClick={() => aoTransferir({ operatorId: operador || null, departmentId: mudouDepartamento ? departamento : null, note: recado })}>
            <ArrowLeftRight size={15} /> Transferir
          </button>
        </div>
      </div>
    </Modal>
  );
}
