import { useEffect, useState } from 'react';
import { Download, FileText, X } from 'lucide-react';
import { urlParaExibir } from '../api';
import type { Midia } from '../tipos';

export function ConteudoMidia({ midia }: { midia: Midia }) {
  const [src, setSrc] = useState<string | null>(midia.url.startsWith('/media/') ? null : midia.url);
  const [erro, setErro] = useState(false);
  const [ampliada, setAmpliada] = useState(false);
  useEffect(() => {
    if (!ampliada) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setAmpliada(false);
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ampliada]);
  useEffect(() => {
    let ativo = true;
    urlParaExibir(midia.url).then((u) => ativo && setSrc(u)).catch(() => ativo && setErro(true));
    return () => { ativo = false; };
  }, [midia.url]);

  if (erro) return <div className="midia-carregando">{midia.type === 'image' ? 'Imagem indisponível' : 'Arquivo indisponível'}</div>;
  if (!src) return <div className="midia-carregando">Carregando…</div>;
  if (midia.type === 'image') return (
    <>
      <img className="midia-img" src={src} alt="Imagem" style={{ cursor: 'zoom-in' }} onClick={() => setAmpliada(true)} onError={() => setErro(true)} />
      {ampliada && (
        <div role="dialog" aria-label="Imagem ampliada" onClick={() => setAmpliada(false)}
             style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ position: 'absolute', top: 12, right: 12, display: 'flex', gap: 8 }}>
            <a className="botao-redondo" href={src} download onClick={(e) => e.stopPropagation()} aria-label="Baixar" title="Baixar"
               style={{ color: '#fff' }}><Download size={20} /></a>
            <button className="botao-redondo" onClick={() => setAmpliada(false)} aria-label="Fechar" title="Fechar"
                    style={{ color: '#fff' }}><X size={22} /></button>
          </div>
          <img src={src} alt="Imagem" onClick={(e) => e.stopPropagation()}
               style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 8, cursor: 'default' }} />
        </div>
      )}
    </>
  );
  if (midia.type === 'video') return <video className="midia-img" src={src} controls preload="metadata" onError={() => setErro(true)} />;
  if (midia.type === 'audio') return <audio src={src} controls preload="metadata" />;
  const nome = midia.fileName || 'Documento';
  return (
    <a className="documento" href={src} download={nome} target="_blank" rel="noreferrer">
      <FileText size={26} />
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{nome}</span>
      <Download size={16} />
    </a>
  );
}
