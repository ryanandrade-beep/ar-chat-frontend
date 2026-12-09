import { useState } from 'react';
import { Download } from 'lucide-react';
import { api, dataHora, hoje, reais } from '../api';
import { ExportarDados } from '../components/Exportar';
import type { Transacao } from '../tipos';
import { Aviso, Indicador, Topo, useCarregar } from '../components/ui';
import type { Plano } from './Planos';
import { useOrdenacao } from '../components/Ordenacao';

export interface DadosAssinatura { plan: Plano | null; status: 'active' | 'overdue' | null; since: string | null; lastCharge: string | null; activeOperators: number }

export function Assinatura() {
  const a = useCarregar(() => api<DadosAssinatura>('/clients/me/subscription'));
  const d = a.dados;
  const pagamentos = useCarregar(() => api<Transacao[]>('/clients/me/payments'));
  const [exportando, setExportando] = useState(false);
  const { ordenados, Th } = useOrdenacao(pagamentos.dados, {
    data: (p) => p.timestamp,
    tipo: (p) => p.type === 'monthly_fee' ? 'Mensalidade do plano' : 'Recarga de créditos',
    valor: (p) => p.amount,
    saldo: (p) => p.balanceAfter,
  });
  const umAnoAtras = (() => { const x = new Date(); x.setFullYear(x.getFullYear() - 1); return x.toLocaleDateString('sv-SE'); })();
  return (
    <>
      <Topo titulo="Assinatura" subtitulo="Seu plano, os preços por mensagem e os operadores em uso." />
      <div className="pagina">
        <Aviso>{a.erro}</Aviso>
        {d && !d.plan && (
          <div className="cartao cartao-corpo">
            <h2>Sem plano contratado</h2>
            <p style={{ color: 'var(--tinta-3)' }}>Você paga só pelas mensagens: R$ 0,25 (normal) e R$ 0,50 (urgente), sem mensalidade e sem limite de operadores. Para contratar um plano, fale com o suporte da plataforma.</p>
          </div>
        )}
        {d?.plan && (
          <>
            {d.status === 'overdue' && <Aviso>A mensalidade deste mês não pôde ser cobrada por falta de saldo. Adicione créditos para regularizar.</Aviso>}
            <div className="grade">
              <Indicador rotulo="Plano" valor={d.plan.name} />
              <Indicador rotulo="Mensalidade" valor={reais(d.plan.monthlyFee)} />
              <Indicador rotulo="Operadores" valor={`${d.activeOperators} de ${d.plan.includedOperators}`} />
              <Indicador rotulo="Situação" valor={d.status === 'active' ? 'Em dia' : 'Em atraso'} />
            </div>
            <div className="cartao">
              <div className="cartao-topo"><h2>Preço por mensagem</h2></div>
              <div className="cartao-corpo grade">
                <Indicador rotulo="Normal" valor={reais(d.plan.normalPrice)} />
                <Indicador rotulo="Urgente" valor={reais(d.plan.urgentPrice)} />
              </div>
            </div>
            <p style={{ color: 'var(--tinta-3)', margin: 0 }}>Desde {dataHora(d.since)} · última mensalidade cobrada em {dataHora(d.lastCharge)}. Para mudar de plano ou contratar mais operadores, fale com o suporte da plataforma.</p>
          </>
        )}

        <div className="cartao tabela-rolagem">
          <div className="cartao-topo">
            <h2>Histórico de pagamentos</h2>
            <button className="botao primario" onClick={() => setExportando(true)}><Download size={16} /> Exportar</button>
          </div>
          <Aviso>{pagamentos.erro}</Aviso>
          <table className="tabela">
            <thead><tr><Th coluna="data">Data</Th><Th coluna="tipo">Tipo</Th><Th coluna="valor">Valor</Th><Th coluna="saldo">Saldo após</Th></tr></thead>
            <tbody>
              {ordenados.map((p) => (
                <tr key={p.id}>
                  <td>{dataHora(p.timestamp)}</td>
                  <td>{p.type === 'monthly_fee' ? 'Mensalidade do plano' : 'Recarga de créditos'}</td>
                  <td>{reais(p.amount)}</td>
                  <td>{reais(p.balanceAfter)}</td>
                </tr>
              ))}
              {!pagamentos.carregando && (pagamentos.dados ?? []).length === 0 && (
                <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--tinta-3)' }}>Nenhum pagamento nos últimos 12 meses.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {exportando && <ExportarDados de={umAnoAtras} ate={hoje()} inicial={{ dataset: 'payments', filtros: {} }} aoFechar={() => setExportando(false)} />}
    </>
  );
}
