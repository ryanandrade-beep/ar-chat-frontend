import { useEffect, useState } from 'react';
import { Copy, KeyRound, MessageCircle, Power, QrCode, RefreshCw, Smartphone } from 'lucide-react';
import { api } from '../api';
import type { Canal as TipoCanal } from '../tipos';
import { Aviso, Campo, Topo, useCarregar } from '../components/ui';
import { useOrdenacao } from '../components/Ordenacao';

interface Situacao { provider: string; connected: boolean; phoneOnline: boolean; detail: string | null }
interface Grupo { id: string; name: string }

export function Canal() {
  const canais = useCarregar(() => api<TipoCanal[]>('/channels'));
  const situacao = useCarregar(() => api<Situacao>('/whatsapp/status'));
  const [modo, setModo] = useState<'qr' | 'codigo' | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const desconectar = async () => {
    if (!confirm('Desconectar o número? As mensagens deixarão de ser entregues até conectar de novo.')) return;
    try {
      await api('/whatsapp/disconnect', { metodo: 'POST' });
      situacao.recarregar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const s = situacao.dados;
  return (
    <>
      <Topo titulo="Canal WhatsApp" subtitulo="Conecte o número de WhatsApp da sua empresa: é por ele que as conversas e campanhas são enviadas e recebidas.">
        <button className="botao" onClick={() => { situacao.recarregar(); canais.recarregar(); }}><RefreshCw size={16} /> Atualizar</button>
      </Topo>
      <div className="pagina">
        <Aviso>{erro ?? canais.erro}</Aviso>
        <div className="canais">
          {canais.dados?.map((c) => (
            <article key={c.id} className={`cartao canal${c.available ? '' : ' indisponivel'}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <span className="canal-icone">{c.id.includes('business') ? <MessageCircle size={22} /> : <Smartphone size={22} />}</span>
                {c.badge ? <span className="selo amarelo">{c.badge}</span>
                  : c.connected ? <span className="selo verde">Conectado</span> : <span className="selo vermelho">Desconectado</span>}
              </div>
              <h2>{c.name}</h2>
              <p style={{ margin: 0, color: 'var(--tinta-3)' }}>{c.description}</p>
            </article>
          ))}
        </div>
        <div className="cartao">
          <div className="cartao-topo">
            <div>
              <h2>WhatsApp Web</h2>
              <small style={{ color: 'var(--tinta-3)' }}>{situacao.erro ?? s?.detail ?? ''}</small>
            </div>
            {s && (s.connected
              ? <span className="selo verde">Conectado {s.phoneOnline ? '· celular online' : '· celular offline'}</span>
              : <span className="selo vermelho">Desconectado</span>)}
          </div>
          <div className="cartao-corpo" style={{ display: 'grid', gap: 16 }}>
            {s?.connected ? (
              <>
                <div className="acoes"><button className="botao perigo" onClick={desconectar}><Power size={16} /> Desconectar</button></div>
                <Grupos />
              </>
            ) : (
              <>
                <div className="abas" style={{ maxWidth: 460 }}>
                  <button className={`aba${modo === 'qr' ? ' ativa' : ''}`} onClick={() => setModo('qr')}><QrCode size={15} /> Ler QR Code</button>
                  <button className={`aba${modo === 'codigo' ? ' ativa' : ''}`} onClick={() => setModo('codigo')}><KeyRound size={15} /> Código no telefone</button>
                </div>
                {modo === 'qr' && <ConectarQr aoConectar={situacao.recarregar} />}
                {modo === 'codigo' && <ConectarCodigo />}
                {!modo && <p style={{ margin: 0, color: 'var(--tinta-3)' }}>Escolha como conectar o número.</p>}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function ConectarQr({ aoConectar }: { aoConectar: () => void }) {
  const [imagem, setImagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    const verificar = async () => {
      try {
        const situacao = await api<Situacao>('/whatsapp/status');
        if (ativo && situacao.connected) aoConectar();
        return situacao.connected;
      } catch {
        return false;
      }
    };
    const gerar = async () => {
      try {
        if (await verificar()) return;
        const r = await api<{ image: string }>('/whatsapp/qr-code');
        if (ativo) { setImagem(r.image); setErro(null); }
      } catch (e) {
        if (ativo) setErro((e as Error).message);
      }
    };
    gerar();
    const idQr = setInterval(gerar, 15000);
    const idStatus = setInterval(verificar, 3000);
    return () => { ativo = false; clearInterval(idQr); clearInterval(idStatus); };
  }, [aoConectar]);

  return (
    <div className="qr">
      <Aviso>{erro}</Aviso>
      {imagem ? <img src={imagem} alt="QR Code para conectar o WhatsApp" /> : !erro && <p>Gerando QR Code…</p>}
      <p style={{ margin: 0, maxWidth: 420 }}>No celular, abra o WhatsApp &gt; <strong>Aparelhos conectados</strong> &gt; <strong>Conectar aparelho</strong> e aponte a câmera para o código.</p>
    </div>
  );
}

function ConectarCodigo() {
  const [telefone, setTelefone] = useState('');
  const [codigo, setCodigo] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const gerar = async () => {
    setErro(null);
    setCodigo(null);
    try {
      setCodigo((await api<{ code: string }>(`/whatsapp/phone-code/${telefone.replace(/\D/g, '')}`)).code);
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 12, maxWidth: 460 }}>
      <Campo rotulo="Número do WhatsApp que será conectado" dica="Com DDI e DDD, ex.: 5544999990000">
        <div className="acoes" style={{ flexWrap: 'nowrap' }}>
          <input className="entrada" value={telefone} onChange={(e) => setTelefone(e.target.value)} inputMode="tel" />
          <button className="botao primario" onClick={gerar} disabled={!telefone}>Gerar código</button>
        </div>
      </Campo>
      <Aviso>{erro}</Aviso>
      {codigo && (
        <div className="qr">
          <span className="codigo">{codigo}</span>
          <button className="botao pequeno" onClick={() => navigator.clipboard?.writeText(codigo)}><Copy size={14} /> Copiar</button>
          <p style={{ margin: 0 }}>No celular: WhatsApp &gt; <strong>Aparelhos conectados</strong> &gt; <strong>Conectar com número de telefone</strong> e digite o código.</p>
        </div>
      )}
    </div>
  );
}

function Grupos() {
  const grupos = useCarregar(() => api<Grupo[]>('/whatsapp/groups?page=1&size=50'));
  const { ordenados, Th } = useOrdenacao(grupos.dados, { grupo: (g) => g.name, id: (g) => g.id });
  return (
    <div>
      <h2 style={{ marginBottom: 8 }}>Grupos do número</h2>
      <Aviso>{grupos.erro}</Aviso>
      <div className="cartao tabela-rolagem" style={{ boxShadow: 'none' }}>
        <table className="tabela">
          <thead><tr><Th coluna="grupo">Grupo</Th><Th coluna="id">ID (use no cadastro de destinatário)</Th></tr></thead>
          <tbody>{ordenados.map((g) => <tr key={g.id}><td>{g.name}</td><td><code>{g.id}</code></td></tr>)}</tbody>
        </table>
        {grupos.dados?.length === 0 && <div className="vazio">Nenhum grupo.</div>}
      </div>
    </div>
  );
}
