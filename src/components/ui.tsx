import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CircleHelp, Clock3, Moon, Sun, X } from 'lucide-react';
import { aplicarTema, temaAtual, type Tema } from '../tema';
import { duracao } from '../api';
import type { Conversa, StatusAtendimento, StatusMensagem } from '../tipos';

export function useCarregar<T>(buscar: () => Promise<T>, dependencias: unknown[] = []) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  const recarregar = useCallback(async () => {
    try {
      setDados(await buscar());
      setErro(null);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, dependencias);
  useEffect(() => { recarregar(); }, [recarregar]);
  return { dados, erro, carregando, recarregar, setDados };
}

export function Topo({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children?: ReactNode }) {
  return (
    <header className="topo">
      <div>
        <h1>{titulo}</h1>
        {subtitulo && <p>{subtitulo}</p>}
      </div>
      {children && <div className="acoes">{children}</div>}
    </header>
  );
}

export function Aviso({ tipo = 'erro', children }: { tipo?: 'erro' | 'ok' | 'info'; children: ReactNode }) {
  if (!children) return null;
  return <div className={`aviso ${tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>{children}</div>;
}

export function Modal({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  return (
    <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="cartao modal" role="dialog" aria-label={titulo}>
        <div className="cartao-topo">
          <h2>{titulo}</h2>
          <button className="botao icone pequeno" onClick={aoFechar} aria-label="Fechar"><X size={16} /></button>
        </div>
        <div className="cartao-corpo">{children}</div>
      </div>
    </div>
  );
}

export function Ajuda({ texto }: { texto: string }) {
  const [aberta, setAberta] = useState(false);
  const [posicao, setPosicao] = useState<CSSProperties>({});
  const botao = useRef<HTMLButtonElement>(null);

  const abrir = () => {
    const r = botao.current?.getBoundingClientRect();
    if (r) {
      const margem = 12;
      const largura = Math.min(280, window.innerWidth - margem * 2);
      const left = Math.min(Math.max(r.left + r.width / 2 - largura / 2, margem), window.innerWidth - largura - margem);
      const acima = r.top > 160;
      setPosicao({ left, width: largura, ...(acima ? { bottom: window.innerHeight - r.top + 8 } : { top: r.bottom + 8 }) });
    }
    setAberta(true);
  };
  useEffect(() => {
    if (!aberta) return;
    const fechar = () => setAberta(false);
    window.addEventListener('scroll', fechar, true);
    window.addEventListener('resize', fechar);
    return () => { window.removeEventListener('scroll', fechar, true); window.removeEventListener('resize', fechar); };
  }, [aberta]);
  return (
    <span className="ajuda" onMouseEnter={abrir} onMouseLeave={() => setAberta(false)}>
      <button ref={botao} type="button" className="ajuda-botao" aria-label={`Ajuda: ${texto}`} aria-expanded={aberta}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (aberta) setAberta(false); else abrir(); }}
              onFocus={abrir} onBlur={() => setAberta(false)}>
        <CircleHelp size={16} />
      </button>
      {aberta && <span role="tooltip" className="ajuda-balao" style={posicao}>{texto}</span>}
    </span>
  );
}

export function Campo({ rotulo, dica, ajuda, children }: { rotulo: string; dica?: string; ajuda?: string; children: ReactNode }) {
  return (
    <div className="campo">
      <label>{rotulo}{ajuda && <Ajuda texto={ajuda} />}</label>
      {children}
      {dica && <small>{dica}</small>}
    </div>
  );
}

export function Indicador({ rotulo, valor }: { rotulo: string; valor: ReactNode }) {
  return (
    <div className="cartao indicador">
      <span>{rotulo}</span>
      <strong>{valor}</strong>
    </div>
  );
}

export const NOMES_ATENDIMENTO: Record<StatusAtendimento, string> = {
  waiting: 'Aguardando', in_progress: 'Em andamento', on_hold: 'Em espera', finished: 'Finalizado',
};

const CORES_ATENDIMENTO: Record<StatusAtendimento, string> = {
  waiting: 'amarelo', in_progress: 'marca', on_hold: 'azul', finished: '',
};

export function SeloAtendimento({ status }: { status: StatusAtendimento }) {
  return <span className={`selo ${CORES_ATENDIMENTO[status]}`}>{NOMES_ATENDIMENTO[status]}</span>;
}

export const NOMES_MENSAGEM: Record<StatusMensagem, string> = {
  queued: 'Na fila', processing: 'Enviando', sent: 'Enviada', delivered: 'Entregue', read: 'Lida', failed: 'Falhou',
};

export function SeloMensagem({ status }: { status: StatusMensagem }) {
  const cor = status === 'failed' ? 'vermelho' : status === 'read' ? 'azul' : status === 'delivered' || status === 'sent' ? 'verde' : 'amarelo';
  return <span className={`selo ${cor}`}>{NOMES_MENSAGEM[status]}</span>;
}

export const iniciais = (nome: string) =>
  nome.replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';

const segundosEntre = (de: string, ate: number) => Math.max(0, Math.round((ate - new Date(de).getTime()) / 1000));

export function TemposDoAtendimento({ ciclo, compacto = false }: { ciclo: Conversa['attendance']; compacto?: boolean }) {
  const [agora, setAgora] = useState(Date.now());
  const aberto = !!ciclo && !ciclo.finishedAt;
  useEffect(() => {
    if (!aberto) return;
    const id = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(id);
  }, [aberto]);
  if (!ciclo) return null;
  const fim = ciclo.finishedAt ? new Date(ciclo.finishedAt).getTime() : agora;
  const espera = segundosEntre(ciclo.openedAt, ciclo.startedAt ? new Date(ciclo.startedAt).getTime() : fim);
  const atendimento = ciclo.startedAt ? segundosEntre(ciclo.startedAt, fim) : null;
  const naFila = !ciclo.startedAt && aberto;
  const cor = naFila ? 'var(--alerta)' : 'var(--tinta-3)';
  const estilo = { display: 'inline-flex', gap: 4, alignItems: 'center', color: cor, whiteSpace: 'nowrap', flexBasis: compacto ? '100%' : undefined } as const;
  if (compacto) {
    return (
      <span style={estilo} title="Tempo de espera e de atendimento">
        <Clock3 size={12} />
        {naFila ? `Esperando há ${duracao(espera)}` : `Esp. ${duracao(espera)} · Atend. ${duracao(atendimento)}`}
        {ciclo.protocol && <> · #{ciclo.protocol}</>}
      </span>
    );
  }
  return (
    <span style={estilo} title="Espera: da mensagem do cliente até o operador iniciar. Atendimento: do início até finalizar.">
      <Clock3 size={12} />
      {naFila ? `Esperando há ${duracao(espera)}` : `Espera ${duracao(espera)} · Atendimento ${duracao(atendimento)}`}
      {ciclo.protocol && <> · Protocolo <strong style={{ userSelect: 'all' }}>{ciclo.protocol}</strong></>}
    </span>
  );
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(temaAtual());
  const alternar = () => {
    const proximo: Tema = tema === 'dark' ? 'light' : 'dark';
    aplicarTema(proximo);
    setTema(proximo);
  };
  return { tema, alternar };
}

export function BotaoTema({ className = 'botao-redondo' }: { className?: string }) {
  const { tema, alternar } = useTema();
  const rotulo = tema === 'dark' ? 'Tema claro' : 'Tema escuro';
  return (
    <button className={className} onClick={alternar} title={rotulo} aria-label={rotulo}>
      {tema === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function corDaEtiqueta(nome: string) {
  let h = 0;
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) % 360;
  return { fundo: `hsl(${h} 70% 50% / .18)`, texto: `hsl(${h} 65% var(--etiqueta-luz))`, borda: `hsl(${h} 70% 50% / .45)` };
}

export function Etiqueta({ nome, aoRemover, aoClicar, tracejada = false }: {
  nome: string; aoRemover?: () => void; aoClicar?: () => void; tracejada?: boolean;
}) {
  const cor = corDaEtiqueta(nome);
  const estilo = {
    background: tracejada ? 'transparent' : cor.fundo, color: cor.texto, border: `1px ${tracejada ? 'dashed' : 'solid'} ${cor.borda}`,
    cursor: aoClicar ? 'pointer' : undefined,
  } as const;
  const conteudo = <>{tracejada ? '+ ' : ''}{nome}{aoRemover && (
    <button type="button" aria-label={`Remover ${nome}`} onClick={aoRemover}
            style={{ border: 0, background: 'none', cursor: 'pointer', padding: 0, color: 'inherit', fontSize: 14, lineHeight: 1 }}>×</button>
  )}</>;
  return aoClicar
    ? <button type="button" className="selo" style={estilo} onClick={aoClicar}>{conteudo}</button>
    : <span className="selo" style={estilo}>{conteudo}</span>;
}
