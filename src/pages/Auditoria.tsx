import { useState } from 'react';
import { Download } from 'lucide-react';
import { api, dataHora, hoje } from '../api';
import { Aviso, Topo, useCarregar } from '../components/ui';
import type { Cliente } from '../tipos';
import { useOrdenacao } from '../components/Ordenacao';

interface Registro {
  id: string; clientId: string; clientName: string; authorId: string | null; authorName: string; action: string;
  actionLabel: string; resource: string | null; detail: string | null; createdAt: string;
}
interface Acao { code: string; label: string }

const dias = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('sv-SE'); };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const aspas = (t: string | null) => `"${(t ?? '').replace(/"/g, '""')}"`;

export function Auditoria() {
  const [empresa, setEmpresa] = useState('');
  const [idDigitado, setIdDigitado] = useState('');
  const [acao, setAcao] = useState('');
  const [busca, setBusca] = useState('');
  const [de, setDe] = useState(dias(7));
  const [ate, setAte] = useState(hoje());
  const clientes = useCarregar(() => api<Cliente[]>('/clients'));
  const acoes = useCarregar(() => api<Acao[]>('/admin/audit/actions'));
  const idTexto = idDigitado.trim();
  const idInvalido = idTexto !== '' && !UUID.test(idTexto);
  const empresaEfetiva = idTexto !== '' ? (idInvalido ? '' : idTexto.toLowerCase()) : empresa;
  const consulta = new URLSearchParams({ limit: '500' });
  if (empresaEfetiva) consulta.set('clientId', empresaEfetiva);
  if (acao) consulta.set('action', acao);
  if (busca.trim()) consulta.set('search', busca.trim());
  if (de) consulta.set('from', de);
  if (ate) consulta.set('to', ate);
  const lista = useCarregar(() => api<Registro[]>(`/admin/audit?${consulta}`), [empresaEfetiva, acao, busca, de, ate]);
  const registros = lista.dados ?? [];
  const { ordenados, Th } = useOrdenacao(lista.dados, {
    data: (r) => r.createdAt,
    empresa: (r) => r.clientName,
    quem: (r) => r.authorName,
    acao: (r) => r.actionLabel,
    recurso: (r) => r.resource,
  });

  const exportar = () => {
    const linhas = [['Data e hora', 'ID da empresa', 'Empresa', 'Quem', 'Ação', 'Recurso', 'Detalhe'].join(';'),
      ...registros.map((r) => [aspas(dataHora(r.createdAt)), aspas(r.clientId), aspas(r.clientName), aspas(r.authorName), aspas(r.actionLabel), aspas(r.resource), aspas(r.detail)].join(';'))];
    const blob = new Blob(['﻿' + linhas.join('\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `auditoria-${hoje()}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <>
      <Topo titulo="Auditoria" subtitulo="Quem fez o quê, e quando, em cada workspace. Útil para o suporte investigar o que aconteceu.">
        <button className="botao" disabled={registros.length === 0} onClick={exportar}><Download size={16} /> Exportar CSV</button>
      </Topo>
      <div className="pagina">
        <Aviso>{lista.erro ?? clientes.erro ?? acoes.erro}</Aviso>
        <div className="cartao">
          <div className="acoes" style={{ padding: 12, flexWrap: 'wrap' }}>
            <input className="entrada" style={{ width: 300 }} placeholder="ID da empresa (cole aqui)" value={idDigitado}
                   onChange={(e) => setIdDigitado(e.target.value)} aria-invalid={idInvalido} />
            <select className="entrada" style={{ width: 'auto' }} value={empresa} disabled={idTexto !== ''} onChange={(e) => setEmpresa(e.target.value)}>
              <option value="">Todas as empresas</option>
              {(clientes.dados ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select className="entrada" style={{ width: 'auto' }} value={acao} onChange={(e) => setAcao(e.target.value)}>
              <option value="">Todas as ações</option>
              {(acoes.dados ?? []).map((a) => <option key={a.code} value={a.code}>{a.label}</option>)}
            </select>
            <input className="entrada" style={{ width: 220 }} placeholder="Quem, recurso ou detalhe" value={busca} onChange={(e) => setBusca(e.target.value)} />
            <input className="entrada" style={{ width: 'auto' }} type="date" value={de} max={ate || undefined} onChange={(e) => { const x = e.target.value; setDe(x); if (x && ate && x > ate) setAte(x); }} aria-label="De" />
            <input className="entrada" style={{ width: 'auto' }} type="date" value={ate} min={de || undefined} onChange={(e) => { const x = e.target.value; setAte(x); if (x && de && x < de) setDe(x); }} aria-label="Até" />
          </div>
          {idInvalido && <p style={{ padding: '0 16px', color: 'var(--perigo, #c0392b)' }}>O ID da empresa deve ter o formato 00000000-0000-0000-0000-000000000000; enquanto isso, o filtro não é aplicado.</p>}
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead><tr><Th coluna="data">Data e hora</Th><Th coluna="empresa">Empresa</Th><Th coluna="quem">Quem</Th><Th coluna="acao">Ação</Th><Th coluna="recurso">Recurso</Th></tr></thead>
              <tbody>
                {ordenados.map((r) => (
                  <tr key={r.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{dataHora(r.createdAt)}</td>
                    <td>{r.clientName}<br /><small style={{ color: 'var(--tinta-3)', cursor: 'pointer' }} title="Clique para filtrar por esta empresa" onClick={() => setIdDigitado(r.clientId)}>{r.clientId}</small></td>
                    <td>{r.authorName}</td>
                    <td><span className="selo azul">{r.actionLabel}</span></td>
                    <td>{r.resource ?? '—'}{r.detail && <><br /><small style={{ color: 'var(--tinta-3)' }}>{r.detail}</small></>}</td>
                  </tr>
                ))}
                {!lista.carregando && registros.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--tinta-3)' }}>Nenhum registro no período.</td></tr>}
              </tbody>
            </table>
          </div>
          {registros.length >= 500 && <p style={{ padding: '8px 16px', color: 'var(--tinta-3)' }}>Mostrando os 500 mais recentes; restrinja o período ou os filtros para ver os demais.</p>}
        </div>
      </div>
    </>
  );
}
