import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { api, reais } from '../api';
import { Campo } from './ui';

export interface ItemEntrega { productId: string | null; name: string; quantity: number; unitPrice: number }
export interface DadosEntrega { address: string; order: string; items: ItemEntrega[]; value: number | null; paymentMethod: string; note: string }
interface Produto { id: string; name: string; price: number; salePrice: number | null; image: string | null; availability: string | null }
interface Catalogo { cartEnabled: boolean; products: Produto[]; nextCursor: string | null }

export const PAGAMENTOS: Record<string, string> = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro', outro: 'Outro' };

export const entregaVazia = (): DadosEntrega => ({ address: '', order: '', items: [], value: null, paymentMethod: 'pix', note: '' });

export function problemaDaEntrega(d: DadosEntrega): string | null {
  if (d.address.trim().length < 5) return 'Informe o endereço da entrega (mínimo 5 caracteres).';
  if (d.items.length === 0 && d.order.trim().length < 2) return 'Escolha produtos do catálogo ou descreva o pedido.';
  if (d.items.length === 0 && (d.value == null || d.value <= 0)) return 'Informe o valor do pedido.';
  return null;
}

export function FormEntrega({ dados, aoMudar }: { dados: DadosEntrega; aoMudar: (d: DadosEntrega) => void }) {
  const [catalogo, setCatalogo] = useState<Produto[]>([]);
  const [proximo, setProximo] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const mudar = (parcial: Partial<DadosEntrega>) => aoMudar({ ...dados, ...parcial });

  const carregar = async (cursor: string | null) => {
    setCarregando(true);
    try {
      const r = await api<Catalogo>(`/catalog/products${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
      setCatalogo((atual) => (cursor ? [...atual, ...r.products] : r.products));
      setProximo(r.nextCursor);
      setErro(null);
    } catch (e) {
      setErro(`Catálogo indisponível: ${(e as Error).message}`);
    } finally {
      setCarregando(false);
    }
  };
  useEffect(() => { carregar(null);  }, []);

  const preco = (p: Produto) => p.salePrice ?? p.price;
  const quantidade = (id: string) => dados.items.find((i) => i.productId === id)?.quantity ?? 0;
  const definir = (p: Produto, qtd: number) => {
    const resto = dados.items.filter((i) => i.productId !== p.id);
    const items = qtd > 0 ? [...resto, { productId: p.id, name: p.name, quantity: qtd, unitPrice: preco(p) }] : resto;
    aoMudar({ ...dados, items, value: items.length ? items.reduce((s, i) => s + i.quantity * i.unitPrice, 0) : dados.value });
  };
  const total = dados.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);

  return (
    <div className="formulario" style={{ borderTop: '1px solid var(--linha)', paddingTop: 12 }}>
      <Campo rotulo="Endereço da entrega" dica="Rua, número, bairro e referência.">
        <input className="entrada" maxLength={300} value={dados.address} onChange={(e) => mudar({ address: e.target.value })} placeholder="Ex.: Rua das Flores, 10 - Centro" />
      </Campo>
      <Campo rotulo="Produtos do catálogo" dica={dados.items.length ? `${dados.items.length} item(ns) · total ${reais(total)}` : 'Opcional: monte o pedido pelo catálogo ou descreva abaixo.'}>
        <div className="cartao" style={{ boxShadow: 'none', maxHeight: 200, overflow: 'auto' }}>
          {catalogo.map((p) => (
            <div key={p.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 12px', borderBottom: '1px solid var(--linha)' }}>
              {p.image && <img src={p.image} alt="" width={32} height={32} style={{ objectFit: 'cover', borderRadius: 6 }} />}
              <span style={{ flex: 1 }}>{p.name}<br /><small style={{ color: 'var(--tinta-3)' }}>{reais(preco(p))}</small></span>
              <button type="button" className="botao pequeno" onClick={() => definir(p, quantidade(p.id) - 1)} disabled={!quantidade(p.id)}><Minus size={12} /></button>
              <strong style={{ minWidth: 18, textAlign: 'center' }}>{quantidade(p.id)}</strong>
              <button type="button" className="botao pequeno" onClick={() => definir(p, quantidade(p.id) + 1)} disabled={quantidade(p.id) >= 999}><Plus size={12} /></button>
            </div>
          ))}
          {erro && <p style={{ margin: 12, color: 'var(--perigo, #c0392b)' }}>{erro}</p>}
          {!erro && !carregando && catalogo.length === 0 && <p style={{ margin: 12, color: 'var(--tinta-3)' }}>Nenhum produto no catálogo.</p>}
          {proximo && <button type="button" className="botao pequeno" style={{ margin: 8 }} disabled={carregando} onClick={() => carregar(proximo)}>{carregando ? 'Carregando…' : 'Carregar mais'}</button>}
        </div>
      </Campo>
      {dados.items.length === 0 && (
        <>
          <Campo rotulo="Pedido (texto)"><textarea className="entrada" rows={2} maxLength={1000} value={dados.order} onChange={(e) => mudar({ order: e.target.value })} placeholder="Ex.: 2 pães franceses e 1 leite" /></Campo>
          <Campo rotulo="Valor do pedido (R$)">
            <input className="entrada" type="number" min={0} step="0.01" value={dados.value ?? ''} onChange={(e) => mudar({ value: e.target.value === '' ? null : Number(e.target.value) })} />
          </Campo>
        </>
      )}
      <Campo rotulo="Forma de pagamento">
        <select className="entrada" value={dados.paymentMethod} onChange={(e) => mudar({ paymentMethod: e.target.value })}>
          {Object.entries(PAGAMENTOS).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        </select>
      </Campo>
      <Campo rotulo="Observação da entrega (opcional)">
        <input className="entrada" maxLength={500} value={dados.note} onChange={(e) => mudar({ note: e.target.value })} placeholder="Ex.: tocar a campainha" />
      </Campo>
    </div>
  );
}
