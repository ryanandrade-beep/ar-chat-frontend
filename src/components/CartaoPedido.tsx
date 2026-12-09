import { useState } from 'react';
import { ChevronDown, ChevronUp, ShoppingBag } from 'lucide-react';
import { reais } from '../api';
import type { PedidoDoCatalogo } from '../tipos';

const VISIVEIS = 3;

export function CartaoPedido({ pedido }: { pedido: PedidoDoCatalogo }) {
  const [aberto, setAberto] = useState(false);
  const unidades = pedido.items.reduce((s, i) => s + i.quantity, 0);
  const itens = aberto ? pedido.items : pedido.items.slice(0, VISIVEIS);
  const escondidos = pedido.items.length - VISIVEIS;
  return (
    <div style={{ display: 'grid', gap: 10, minWidth: 240, maxWidth: 340 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <ShoppingBag size={18} />
        <div>
          <strong>{pedido.items.length} {pedido.items.length === 1 ? 'item' : 'itens'}</strong>
          {unidades !== pedido.items.length && <small style={{ color: 'var(--tinta-3)' }}> · {unidades} unidades</small>}
          <br /><strong style={{ fontSize: 15 }}>{reais(pedido.total)}</strong>
        </div>
      </div>
      <div style={{ display: 'grid', gap: 8, maxHeight: aberto ? 320 : undefined, overflow: aberto ? 'auto' : undefined }}>
        {itens.map((i, n) => (
          <div key={`${i.productId ?? i.name}-${n}`} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {i.image
              ? <img src={i.image} alt="" width={52} height={52} loading="lazy" style={{ objectFit: 'cover', borderRadius: 10, flexShrink: 0 }} />
              : <span style={{ width: 52, height: 52, borderRadius: 10, background: 'var(--linha)', display: 'grid', placeItems: 'center', flexShrink: 0 }}><ShoppingBag size={18} /></span>}
            <span style={{ minWidth: 0 }}>
              <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{i.name}</strong>
              <small style={{ color: 'var(--tinta-3)' }}>{reais(i.unitPrice)} · Quantidade: {i.quantity}</small>
            </span>
          </div>
        ))}
      </div>
      {escondidos > 0 && (
        <button type="button" className="botao pequeno" onClick={() => setAberto(!aberto)}>
          {aberto ? <><ChevronUp size={14} /> Mostrar menos</> : <><ChevronDown size={14} /> Ver mais {escondidos} {escondidos === 1 ? 'item' : 'itens'}</>}
        </button>
      )}
    </div>
  );
}
