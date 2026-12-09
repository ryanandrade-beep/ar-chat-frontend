import dadosGravados from './treino-dados.json';

type Json = any;
const base: Record<string, Json> = structuredClone(dadosGravados as Record<string, Json>);
const atraso = () => new Promise((r) => setTimeout(r, 120));
const id = () => crypto.randomUUID();
const agora = () => new Date().toISOString();
const dono = base['POST /auth']?.operatorId as string;

function lado(): 'A' | 'E' {
  try {
    const s = JSON.parse(localStorage.getItem('archat.sessao') ?? 'null');
    return s?.perfil === 'admin' ? 'A' : 'E';
  } catch {
    return 'E';
  }
}

const semQuery = (p: string) => p.split('?')[0];

function chaveDe(caminho: string): string | undefined {
  const prefixo = `${lado()} GET `;
  if (prefixo + caminho in base) return prefixo + caminho;
  const alvo = semQuery(caminho);
  return Object.keys(base).find((k) => k.startsWith(prefixo) && semQuery(k.slice(prefixo.length)) === alvo);
}

const conversas = () => (base['E GET /conversations'] ?? []) as Json[];
const conversa = (cid: string) => conversas().find((c) => c.id === cid);
const mensagensDe = (cid: string) => (base[`E GET /conversations/${cid}/messages`] ??= []) as Json[];

function registrarMensagem(cid: string, conteudo: string, extra: Json = {}) {
  const m = {
    id: id(), conversationId: cid, content: conteudo, internal: false, sentBy: { type: 'client' }, automatic: false,
    timestamp: agora(), priority: extra.priority === 'urgent' ? 'urgent' : 'normal', status: 'read',
    cost: extra.internal ? 0 : extra.priority === 'urgent' ? 0.5 : 0.25, attempts: 1, updatedAt: agora(), ...extra,
  };
  mensagensDe(cid).push(m);
  const c = conversa(cid);
  if (c && !m.internal) {
    Object.assign(c, { lastMessageContent: conteudo, lastMessageTime: m.timestamp });
    if (c.status === 'waiting' || c.status === 'finished') Object.assign(c, { status: 'in_progress', operatorId: dono, operatorName: 'Supermercado São Pedro' });
  }
  return m;
}

function acaoNaConversa(cid: string, acao: string, corpo: Json) {
  const c = conversa(cid);
  if (!c) return {};
  switch (acao) {
    case 'assign': Object.assign(c, { operatorId: corpo?.operatorId ?? null, operatorName: corpo?.operatorId ? 'Supermercado São Pedro' : null, status: corpo?.operatorId ? 'in_progress' : 'waiting' }); break;
    case 'hold': c.status = 'on_hold'; break;
    case 'resume': c.status = 'in_progress'; break;
    case 'finish': Object.assign(c, corpo?.destination === 'general' ? { status: 'waiting', operatorId: null, operatorName: null } : { status: 'finished' }); break;
    case 'read': c.unreadCount = 0; break;
    case 'notes': registrarMensagem(cid, corpo?.content ?? '', { internal: true, cost: 0 }); break;
    case 'transfer': if (corpo?.note) registrarMensagem(cid, corpo.note, { internal: true, cost: 0 }); break;
    default: break;
  }
  return c;
}

function colecao(caminho: string): Json[] | undefined {
  const k = chaveDe(caminho);
  return k && Array.isArray(base[k]) ? (base[k] as Json[]) : undefined;
}

export async function responderTreino<T>(caminho: string, metodo: string, corpo: Json): Promise<T> {
  await atraso();
  const p = semQuery(caminho);

  if (metodo === 'POST' && p === '/admin/auth') return base['POST /admin/auth'];
  if (metodo === 'POST' && ['/auth', '/auth/login', '/auth/register'].includes(p)) return base['POST /auth'];

  let m: RegExpMatchArray | null;
  if ((m = p.match(/^\/conversations\/([^/]+)\/photo$/))) return { url: null } as T;
  if (metodo === 'GET' && (m = p.match(/^\/conversations\/([^/]+)\/messages$/))) return mensagensDe(m[1]) as T;
  if (metodo === 'GET' && (m = p.match(/^\/conversations\/([^/]+)$/)) && m[1] !== 'summary') return (conversa(m[1]) ?? {}) as T;
  if (metodo !== 'GET' && (m = p.match(/^\/conversations\/([^/]+)\/([a-z-]+)$/))) return acaoNaConversa(m[1], m[2], corpo) as T;
  if (metodo === 'POST' && p === '/messages') {
    const cid = corpo?.conversationId;
    if (cid) return registrarMensagem(cid, corpo?.content ?? corpo?.contact?.name ?? '(mensagem)', { priority: corpo?.priority, media: corpo?.media }) as T;
    return { id: id() } as T;
  }

  if (metodo === 'GET') {
    const k = chaveDe(caminho);
    return (k ? base[k] : []) as T;
  }

  const lista = colecao(p);
  if (lista && metodo === 'POST') {
    const novo = { id: id(), createdAt: agora(), active: true, ...corpo };
    lista.unshift(novo);
    return novo as T;
  }
  const pai = p.replace(/\/[^/]+$/, '');
  const doPai = colecao(pai);
  const itemId = p.split('/').pop();
  if (doPai && itemId) {
    const i = doPai.findIndex((x) => x.id === itemId);
    if (metodo === 'DELETE') { if (i >= 0) doPai.splice(i, 1); return undefined as T; }
    if (i >= 0) { Object.assign(doPai[i], corpo ?? {}); return doPai[i] as T; }
  }
  return (corpo ?? {}) as T;
}
