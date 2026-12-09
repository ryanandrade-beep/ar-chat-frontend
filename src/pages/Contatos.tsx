import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookUser, MessageSquarePlus, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { api } from '../api';
import type { Destinatario } from '../tipos';
import { Ajuda, Aviso, Campo, Etiqueta, Modal, Topo, iniciais, useCarregar } from '../components/ui';
import { digitos, mascaraTelefone } from '../mascaras';
import { useOrdenacao } from '../components/Ordenacao';

type Edicao = Partial<Destinatario> & { type: 'contact' | 'group' };

export function Contatos() {
  const contatos = useCarregar(() => api<Destinatario[]>('/recipients'));
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [conversaCom, setConversaCom] = useState<Destinatario | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [params] = useSearchParams();
  const [filtro, setFiltro] = useState(params.get('q') ?? '');
  useEffect(() => setFiltro(params.get('q') ?? ''), [params]);
  const [importar, setImportar] = useState(false);
  const [novoGrupo, setNovoGrupo] = useState(false);
  const [ok, setOk] = useState<string | null>(null);

  const excluir = async (d: Destinatario) => {
    if (!confirm(`Excluir ${d.name}?`)) return;
    setErro(null);
    try {
      await api(`/recipients/${d.id}`, { metodo: 'DELETE' });
      contatos.recarregar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const lista = (contatos.dados ?? []).filter((d) => `${d.name} ${d.phone}`.toLowerCase().includes(filtro.toLowerCase()));
  const { ordenados, Th } = useOrdenacao(lista, {
    nome: (d) => d.name,
    telefone: (d) => d.phone,
    tipo: (d) => d.type === 'group' ? 'Grupo' : 'Contato',
    etiquetas: (d) => (d.tags ?? []).join(', '),
    ofertas: (d) => !!d.acceptsMarketing,
  });

  return (
    <>
      <Topo titulo="Contatos e grupos" subtitulo="Destinatários das respostas e das campanhas.">
        <button className="botao" onClick={() => setImportar(true)}><BookUser size={16} /> Importar da agenda</button>
        <button className="botao" onClick={() => setNovoGrupo(true)}><Users size={16} /> Novo grupo</button>
        <button className="botao primario" onClick={() => setEdicao({ type: 'contact', acceptsMarketing: true })}><Plus size={16} /> Novo contato</button>
      </Topo>
      <div className="pagina">
        <Aviso tipo="ok">{ok}</Aviso>
        <Aviso>{erro ?? contatos.erro}</Aviso>
        <div className="cartao">
          <div className="cartao-topo">
            <h2>{contatos.dados?.length ?? 0} destinatário(s)</h2>
            <input className="entrada" style={{ maxWidth: 280 }} placeholder="Buscar" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
          </div>
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead><tr><Th coluna="nome">Nome</Th><Th coluna="telefone">Telefone / ID do grupo</Th><Th coluna="tipo">Tipo</Th><Th coluna="etiquetas">Etiquetas</Th><Th coluna="ofertas">Aceita ofertas</Th><th></th></tr></thead>
              <tbody>
                {ordenados.map((d) => (
                  <tr key={d.id}>
                    <td><span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><span className="avatar" style={{ width: 32, height: 32, fontSize: 12 }}>{d.type === 'group' ? <Users size={15} /> : iniciais(d.name)}</span>{d.name}</span></td>
                    <td>{d.phone}</td>
                    <td><span className="selo">{d.type === 'group' ? 'Grupo' : 'Contato'}</span></td>
                    <td><div className="acoes" style={{ gap: 4 }}>{(d.tags ?? []).map((t) => <Etiqueta key={t} nome={t} />)}</div></td>
                    <td>{d.acceptsMarketing ? <span className="selo verde">Sim</span> : <span className="selo">Não</span>}</td>
                    <td>
                      <div className="acoes" style={{ justifyContent: 'flex-end' }}>
                        <button className="botao pequeno" onClick={() => setConversaCom(d)}><MessageSquarePlus size={15} /> Mensagem</button>
                        <button className="botao icone pequeno" aria-label="Alterar" onClick={() => setEdicao({ ...d })}><Pencil size={15} /></button>
                        <button className="botao icone pequeno perigo" aria-label="Excluir" onClick={() => excluir(d)}><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {lista.length === 0 && !contatos.carregando && <div className="vazio">Nenhum destinatário.</div>}
          </div>
        </div>
      </div>
      {edicao && <EditarContato inicial={edicao} aoFechar={() => setEdicao(null)} aoSalvar={() => { setEdicao(null); contatos.recarregar(); }} />}
      {novoGrupo && <NovoGrupo contatos={(contatos.dados ?? []).filter((d) => d.type !== 'group')} aoFechar={() => setNovoGrupo(false)}
                              aoCriar={(g) => { setNovoGrupo(false); setOk(`Grupo "${g.name}" criado no WhatsApp e cadastrado.`); contatos.recarregar(); }} />}
      {importar && <ImportarAgenda aoFechar={() => setImportar(false)} aoImportar={(m) => { setImportar(false); setOk(m); contatos.recarregar(); }} />}
      {conversaCom && <PrimeiraMensagem destinatario={conversaCom} aoFechar={() => setConversaCom(null)} />}
    </>
  );
}

function EditarContato({ inicial, aoFechar, aoSalvar }: { inicial: Edicao; aoFechar: () => void; aoSalvar: () => void }) {
  const [d, setD] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const grupo = d.type === 'group';
  const [tags, setTags] = useState<string[]>(d.tags ?? []);
  const [novaTag, setNovaTag] = useState('');
  const existentes = useCarregar(() => api<string[]>('/recipients/tags'));
  const [aberta, setAberta] = useState(false);
  const digitado = novaTag.trim().toLowerCase();
  const opcoes = (existentes.dados ?? []).filter((t) => !tags.includes(t) && (!digitado || t.includes(digitado)));
  const escolherTag = (t: string) => { setTags([...tags, t]); setNovaTag(''); setAberta(false); };
  const adicionarTag = () => {
    const t = novaTag.trim().replace(/\s+/g, ' ').toLowerCase();
    if (!t) return;
    if (!/^[\p{L}0-9][\p{L}\p{M}0-9 _-]{0,29}$/u.test(t)) { setErro('Etiqueta inválida: use até 30 letras, números, espaço, hífen ou sublinhado'); return; }
    if (!tags.includes(t) && tags.length >= 10) { setErro('Cada contato pode ter no máximo 10 etiquetas'); return; }
    setErro(null);
    if (!tags.includes(t)) setTags([...tags, t]);
    setNovaTag('');
  };

  const salvar = async () => {
    setErro(null);
    try {
      const corpo = { type: d.type, name: d.name, phone: d.phone, acceptsMarketing: !!d.acceptsMarketing, tags };
      await api(d.id ? `/recipients/${d.id}` : '/recipients', { metodo: d.id ? 'PUT' : 'POST', corpo });
      aoSalvar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  return (
    <Modal titulo={`${d.id ? 'Alterar' : 'Novo'} ${grupo ? 'grupo' : 'contato'}`} aoFechar={aoFechar}>
      <div className="formulario">
        <Campo rotulo="Nome"><input className="entrada" value={d.name ?? ''} onChange={(e) => setD({ ...d, name: e.target.value })} /></Campo>
        <Campo rotulo={grupo ? 'ID do grupo' : 'Telefone com DDD'} dica={grupo ? 'Ex.: 120363019502650977-group (veja em Canal > Grupos)' : 'Ex.: 5544999990000'}>
          <input className="entrada" value={d.phone ?? ''} inputMode={grupo ? 'text' : 'numeric'}
                 onChange={(e) => setD({ ...d, phone: grupo ? e.target.value.replace(/[^\d-]/g, '') : digitos(e.target.value).slice(0, 13) })} />
        </Campo>
        <Campo rotulo="Etiquetas" ajuda="Marcadores livres para agrupar contatos. Na campanha, escolha uma etiqueta para enviar só para esse grupo." dica="Servem para filtrar o público ao criar uma campanha (ex.: vip, açougue, centro). Enter ou vírgula adiciona.">
          <div className="acoes" style={{ gap: 6, marginBottom: 6 }}>
            {tags.map((t) => <Etiqueta key={t} nome={t} aoRemover={() => setTags(tags.filter((x) => x !== t))} />)}
          </div>
          <div style={{ display: 'flex', gap: 8, position: 'relative' }}>
            <div style={{ flex: 1, position: 'relative' }}>
              <input className="entrada" style={{ width: '100%' }} value={novaTag} maxLength={30} placeholder="Digite ou escolha uma etiqueta" autoComplete="off"
                     onFocus={() => setAberta(true)} onBlur={() => setTimeout(() => setAberta(false), 150)}
                     onChange={(e) => { setNovaTag(e.target.value.replace(',', '')); setAberta(true); }}
                     onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); adicionarTag(); } }} />
              {aberta && opcoes.length > 0 && (
                <div className="cartao" style={{ position: 'absolute', left: 0, right: 0, top: '100%', marginTop: 4, zIndex: 20, maxHeight: 200, overflow: 'auto', padding: 6 }}>
                  <small style={{ color: 'var(--tinta-3)', padding: '2px 6px', display: 'block' }}>
                    {novaTag.trim() ? 'Etiquetas que combinam' : 'Etiquetas já usadas em outros contatos'}
                  </small>
                  <div className="acoes" style={{ gap: 6, padding: 6 }}>
                    {opcoes.map((t) => <Etiqueta key={t} nome={t} tracejada aoClicar={() => escolherTag(t)} />)}
                  </div>
                </div>
              )}
            </div>
            <button type="button" className="botao" onClick={adicionarTag}>Adicionar</button>
          </div>
        </Campo>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="checkbox" checked={!!d.acceptsMarketing} onChange={(e) => setD({ ...d, acceptsMarketing: e.target.checked })} />
          Aceita receber ofertas (consentimento LGPD)<Ajuda texto="Marque só se o contato autorizou receber promoções. Sem isso, ele não entra em nenhuma campanha (LGPD)." />
        </label>
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={salvar}>Salvar</button>
        </div>
      </div>
    </Modal>
  );
}

function NovoGrupo({ contatos, aoFechar, aoCriar }: { contatos: Destinatario[]; aoFechar: () => void; aoCriar: (g: Destinatario) => void }) {
  const [nome, setNome] = useState('');
  const [busca, setBusca] = useState('');
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [ofertas, setOfertas] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const termo = busca.trim().toLowerCase();
  const visiveis = contatos.filter((c) => !termo || `${c.name} ${c.phone}`.toLowerCase().includes(termo) || (c.tags ?? []).some((t) => t.includes(termo)));
  const alternar = (id: string) => setEscolhidos((atual) => atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]);
  const porId = new Map(contatos.map((c) => [c.id, c]));

  const criar = async () => {
    setErro(null);
    if (!nome.trim()) { setErro('Informe o nome do grupo'); return; }
    if (escolhidos.length === 0) { setErro('Escolha ao menos um contato'); return; }
    setCriando(true);
    try {
      aoCriar(await api<Destinatario>('/recipients/groups', { metodo: 'POST', corpo: { name: nome.trim(), memberIds: escolhidos, acceptsMarketing: ofertas } }));
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCriando(false);
    }
  };

  return (
    <Modal titulo="Novo grupo" aoFechar={aoFechar}>
      <div className="formulario">
        <Campo rotulo="Nome do grupo"><input className="entrada" value={nome} maxLength={100} autoFocus placeholder="Ex.: Clientes VIP do açougue" onChange={(e) => setNome(e.target.value)} /></Campo>
        <Campo rotulo={`Participantes (${escolhidos.length})`} dica="O grupo é criado no WhatsApp conectado com os contatos escolhidos; o seu número fica como administrador.">
          {escolhidos.length > 0 && (
            <div className="acoes" style={{ gap: 6, marginBottom: 8 }}>
              {escolhidos.map((id) => <Etiqueta key={id} nome={porId.get(id)?.name ?? id} aoRemover={() => alternar(id)} />)}
            </div>
          )}
          <input className="entrada" value={busca} placeholder="Buscar contato por nome, telefone ou etiqueta" onChange={(e) => setBusca(e.target.value)} />
          <div className="cartao" style={{ marginTop: 8, maxHeight: 260, overflow: 'auto', padding: 4 }}>
            {visiveis.map((c) => (
              <label key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 10px', borderRadius: 10, cursor: 'pointer' }}>
                <input type="checkbox" checked={escolhidos.includes(c.id)} onChange={() => alternar(c.id)} />
                <span className="avatar" style={{ width: 28, height: 28, fontSize: 11 }}>{iniciais(c.name)}</span>
                <span style={{ flex: 1 }}>{c.name}</span>
                <small style={{ color: 'var(--tinta-3)' }}>{c.phone}</small>
              </label>
            ))}
            {visiveis.length === 0 && <div className="vazio">Nenhum contato encontrado.</div>}
          </div>
        </Campo>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="checkbox" checked={ofertas} onChange={(e) => setOfertas(e.target.checked)} />
          Grupo pode receber campanhas de ofertas
        </label>
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={criar} disabled={criando}>{criando ? 'Criando…' : 'Criar grupo'}</button>
        </div>
      </div>
    </Modal>
  );
}

function PrimeiraMensagem({ destinatario, aoFechar }: { destinatario: Destinatario; aoFechar: () => void }) {
  const navegar = useNavigate();
  const [texto, setTexto] = useState('');
  const [prioridade, setPrioridade] = useState('normal');
  const [erro, setErro] = useState<string | null>(null);

  const enviar = async () => {
    setErro(null);
    try {
      await api('/messages', { corpo: { recipientId: destinatario.id, content: texto, priority: prioridade } });
      navegar('/atendimento');
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  return (
    <Modal titulo={`Mensagem para ${destinatario.name}`} aoFechar={aoFechar}>
      <div className="formulario">
        <textarea className="entrada" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Digite a mensagem" />
        <select className="entrada" value={prioridade} onChange={(e) => setPrioridade(e.target.value)}>
          <option value="normal">Normal · R$ 0,25</option><option value="urgent">Urgente · R$ 0,50</option>
        </select>
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={enviar} disabled={!texto.trim()}>Enviar</button>
        </div>
      </div>
    </Modal>
  );
}

interface ContatoAgenda { phone: string; name: string; alreadySaved: boolean }

function ImportarAgenda({ aoFechar, aoImportar }: { aoFechar: () => void; aoImportar: (mensagem: string) => void }) {
  const agenda = useCarregar(() => api<ContatoAgenda[]>('/recipients/whatsapp-contacts?page=1&size=200'));
  const [escolhidos, setEscolhidos] = useState<Set<string>>(new Set());
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const novos = (agenda.dados ?? []).filter((c) => !c.alreadySaved);
  const lista = (agenda.dados ?? []).filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(busca.toLowerCase()));

  const alternar = (telefone: string) => {
    const proximo = new Set(escolhidos);
    if (proximo.has(telefone)) proximo.delete(telefone); else proximo.add(telefone);
    setEscolhidos(proximo);
  };

  const importar = async () => {
    setErro(null);
    setEnviando(true);
    try {
      const contacts = (agenda.dados ?? []).filter((c) => escolhidos.has(c.phone)).map((c) => ({ phone: c.phone, name: c.name }));
      const r = await api<{ imported: number; skipped: number }>('/recipients/import', { corpo: { contacts } });
      aoImportar(`${r.imported} contato(s) importado(s)${r.skipped ? `, ${r.skipped} já existiam` : ''}. Marque quem aceitou receber ofertas antes de enviar campanhas.`);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal titulo="Importar contatos da agenda do WhatsApp" aoFechar={aoFechar}>
      <div className="formulario">
        <p style={{ margin: 0, color: 'var(--tinta-3)' }}>Contatos salvos no celular conectado. Os importados entram sem consentimento para ofertas (LGPD).</p>
        <Aviso>{erro ?? agenda.erro}</Aviso>
        <div className="acoes">
          <input className="entrada" style={{ flex: 1 }} placeholder="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <button className="botao pequeno" onClick={() => setEscolhidos(new Set(novos.map((c) => c.phone)))}>Selecionar novos ({novos.length})</button>
        </div>
        <div className="cartao" style={{ boxShadow: 'none', maxHeight: 320, overflow: 'auto' }}>
          {agenda.carregando && <div className="vazio">Buscando contatos…</div>}
          {lista.map((c) => (
            <label key={c.phone} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 12px', borderBottom: '1px solid var(--linha)', opacity: c.alreadySaved ? .55 : 1 }}>
              <input type="checkbox" disabled={c.alreadySaved} checked={escolhidos.has(c.phone)} onChange={() => alternar(c.phone)} />
              <span style={{ flex: 1 }}>{c.name}<br /><small style={{ color: 'var(--tinta-3)' }}>+{c.phone.slice(0, 2)} {mascaraTelefone(c.phone.slice(2))}</small></span>
              {c.alreadySaved && <span className="selo">Já cadastrado</span>}
            </label>
          ))}
          {!agenda.carregando && (agenda.dados ?? []).length === 0 && !agenda.erro && <div className="vazio">Nenhum contato na agenda do número conectado.</div>}
        </div>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={importar} disabled={enviando || escolhidos.size === 0}>Importar {escolhidos.size || ''}</button>
        </div>
      </div>
    </Modal>
  );
}
