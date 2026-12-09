import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { api, reais } from '../api';
import { Aviso, Campo, Modal, Topo, useCarregar } from '../components/ui';

export interface Plano {
  id: string; name: string; monthlyFee: number; includedOperators: number; normalPrice: number; urgentPrice: number;
  active: boolean; createdAt: string;
}

export function Planos() {
  const planos = useCarregar(() => api<Plano[]>('/plans'));
  const [edicao, setEdicao] = useState<Partial<Plano> | null>(null);
  return (
    <>
      <Topo titulo="Planos" subtitulo="Mensalidade, operadores incluídos e preço de cada mensagem. Vincule o plano em Workspaces.">
        <button className="botao primario" onClick={() => setEdicao({ active: true, includedOperators: 2, normalPrice: 0.25, urgentPrice: 0.5, monthlyFee: 0 })}>
          <Plus size={16} /> Novo plano
        </button>
      </Topo>
      <div className="pagina">
        <Aviso>{planos.erro}</Aviso>
        <div className="canais">
          {planos.dados?.map((p) => (
            <article key={p.id} className={`cartao canal${p.active ? '' : ' indisponivel'}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2>{p.name}</h2>
                {p.active ? <span className="selo verde">Ativo</span> : <span className="selo">Inativo</span>}
              </div>
              <div><strong style={{ fontSize: 26, fontFamily: 'Instrument Sans' }}>{reais(p.monthlyFee)}</strong><small style={{ color: 'var(--tinta-3)' }}> /mês</small></div>
              <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--tinta-2)' }}>
                <li>Até {p.includedOperators} operador(es)</li>
                <li>Mensagem normal {reais(p.normalPrice)}</li>
                <li>Mensagem urgente {reais(p.urgentPrice)}</li>
              </ul>
              <button className="botao pequeno" style={{ alignSelf: 'flex-start' }} onClick={() => setEdicao(p)}><Pencil size={14} /> Editar</button>
            </article>
          ))}
        </div>
        {planos.dados?.length === 0 && <div className="cartao vazio">Nenhum plano. Sem plano, as workspaces pagam R$ 0,25 / R$ 0,50 por mensagem, sem mensalidade.</div>}
      </div>
      {edicao && <EditarPlano inicial={edicao} aoFechar={() => setEdicao(null)} aoSalvar={() => { setEdicao(null); planos.recarregar(); }} />}
    </>
  );
}

function EditarPlano({ inicial, aoFechar, aoSalvar }: { inicial: Partial<Plano>; aoFechar: () => void; aoSalvar: () => void }) {
  const [p, setP] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const num = (v: string) => (v === '' ? undefined : Number(v));
  const salvar = async () => {
    setErro(null);
    try {
      const corpo = { name: p.name, monthlyFee: p.monthlyFee, includedOperators: p.includedOperators, normalPrice: p.normalPrice, urgentPrice: p.urgentPrice, active: p.active };
      await api(p.id ? `/plans/${p.id}` : '/plans', { metodo: p.id ? 'PUT' : 'POST', corpo });
      aoSalvar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  return (
    <Modal titulo={p.id ? `Editar ${inicial.name}` : 'Novo plano'} aoFechar={aoFechar}>
      <div className="formulario">
        <Campo rotulo="Nome"><input className="entrada" value={p.name ?? ''} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Essencial" /></Campo>
        <div className="linha-form">
          <Campo rotulo="Mensalidade (R$)"><input className="entrada" type="number" min="0" step="0.01" value={p.monthlyFee ?? ''} onChange={(e) => setP({ ...p, monthlyFee: num(e.target.value) })} /></Campo>
          <Campo rotulo="Operadores incluídos"><input className="entrada" type="number" min="1" step="1" value={p.includedOperators ?? ''} onChange={(e) => setP({ ...p, includedOperators: num(e.target.value) })} /></Campo>
        </div>
        <div className="linha-form">
          <Campo rotulo="Mensagem normal (R$)"><input className="entrada" type="number" min="0.01" step="0.01" value={p.normalPrice ?? ''} onChange={(e) => setP({ ...p, normalPrice: num(e.target.value) })} /></Campo>
          <Campo rotulo="Mensagem urgente (R$)"><input className="entrada" type="number" min="0.01" step="0.01" value={p.urgentPrice ?? ''} onChange={(e) => setP({ ...p, urgentPrice: num(e.target.value) })} /></Campo>
        </div>
        {p.id && (
          <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={!!p.active} onChange={(e) => setP({ ...p, active: e.target.checked })} /> Plano ativo (aceita novas assinaturas)</label>
        )}
        <Aviso tipo="info">Alterações valem para as próximas mensagens e mensalidades; o que já foi cobrado não muda.</Aviso>
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={salvar}>Salvar</button>
        </div>
      </div>
    </Modal>
  );
}
