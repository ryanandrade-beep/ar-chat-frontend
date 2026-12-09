import { useState } from 'react';
import { FileSpreadsheet, FileText, StickyNote, Table2 } from 'lucide-react';
import { api, baixarArquivo, dataHora, duracao } from '../api';
import { Aviso, Modal, useCarregar } from './ui';

interface Linha {
  id: string; kind: 'customer' | 'operator' | 'note' | 'campaign'; author: string; content: string;
  mediaType: string | null; fileName: string | null; timestamp: string; status: string;
}
interface Historico {
  id: string; conversationId: string; recipient: string; recipientPhone: string; startedBy: 'customer' | 'company';
  status: string; operatorName: string | null; openedAt: string; startedAt: string | null; firstResponseAt: string | null;
  finishedAt: string | null; waitSeconds: number | null; firstResponseSeconds: number | null; serviceSeconds: number | null;
  messagesSent: number; messagesReceived: number; closingNote: string | null; messages: Linha[];
}

const SITUACAO: Record<string, string> = {
  aguardando: 'Aguardando', em_andamento: 'Em andamento', em_espera: 'Em espera', finalizado: 'Finalizado',
};
const FORMATOS: { id: 'pdf' | 'txt' | 'csv' | 'xlsx'; nome: string; icone: typeof Table2 }[] = [
  { id: 'pdf', nome: 'PDF', icone: FileText },
  { id: 'txt', nome: 'TXT', icone: FileText },
  { id: 'csv', nome: 'CSV', icone: Table2 },
  { id: 'xlsx', nome: 'Excel', icone: FileSpreadsheet },
];

function Marco({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div style={{ display: 'grid', gap: 2, minWidth: 130 }}>
      <small style={{ color: 'var(--tinta-3)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{rotulo}</small>
      <strong>{valor}</strong>
      {detalhe && <small style={{ color: 'var(--tinta-3)' }}>{detalhe}</small>}
    </div>
  );
}

export function HistoricoDoAtendimento({ atendimentoId, aoFechar }: { atendimentoId: string; aoFechar: () => void }) {
  const h = useCarregar(() => api<Historico>(`/attendances/${atendimentoId}`), [atendimentoId]);
  const [gerando, setGerando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const d = h.dados;

  const exportar = async (formato: string) => {
    if (!d) return;
    setErro(null);
    setGerando(formato);
    try {
      await baixarArquivo(`/attendances/${atendimentoId}/export?format=${formato}`, `conversa-${d.recipient.toLowerCase().replace(/[^\p{L}0-9]+/gu, '-')}.${formato}`);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setGerando(null);
    }
  };

  return (
    <Modal titulo={d ? `Histórico · ${d.recipient}` : 'Histórico do atendimento'} aoFechar={aoFechar}>
      <div className="formulario">
        <Aviso>{h.erro}</Aviso>
        {d && (
          <>
            <div className="acoes" style={{ gap: 6 }}>
              <span className="selo">{d.recipientPhone}</span>
              <span className={`selo ${d.status === 'finalizado' ? 'verde' : 'amarelo'}`}>{SITUACAO[d.status] ?? d.status}</span>
              <span className="selo">{d.startedBy === 'customer' ? 'Iniciado pelo cliente' : 'Iniciado pela empresa'}</span>
              {d.operatorName && <span className="selo azul">Operador: {d.operatorName}</span>}
            </div>

            <div className="cartao cartao-corpo" style={{ display: 'flex', gap: 24, flexWrap: 'wrap', boxShadow: 'none' }}>
              <Marco rotulo="Aberto" valor={dataHora(d.openedAt)} />
              <Marco rotulo="Espera" valor={duracao(d.waitSeconds)} detalhe={d.startedAt ? `Iniciado ${dataHora(d.startedAt)}` : 'Ainda não iniciado'} />
              <Marco rotulo="1ª resposta" valor={duracao(d.firstResponseSeconds)} detalhe={d.firstResponseAt ? dataHora(d.firstResponseAt) : undefined} />
              <Marco rotulo="Atendimento" valor={duracao(d.serviceSeconds)} detalhe={d.finishedAt ? `Finalizado ${dataHora(d.finishedAt)}` : 'Em aberto'} />
            </div>

            {d.closingNote && <Aviso tipo="info">Observação do encerramento: {d.closingNote}</Aviso>}

            <div className="chat-mensagens" style={{ maxHeight: 360, overflowY: 'auto', borderRadius: 14, padding: '14px 16px' }}>
              {d.messages.length === 0 && <div className="vazio">Nenhuma mensagem neste atendimento.</div>}
              {d.messages.map((m) => (
                <div key={m.id} className={`bolha${m.kind === 'customer' ? '' : m.kind === 'note' ? ' nota' : ' saida'}`}
                     style={m.kind === 'campaign' ? { borderLeft: '3px solid var(--marca)' } : undefined}>
                  <small style={{ display: 'flex', gap: 4, alignItems: 'center', fontWeight: 600, color: 'var(--marca-escura)' }}>
                    {m.kind === 'note' && <StickyNote size={12} />}{m.author}
                  </small>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
                  <div className="rodape">
                    <span>{dataHora(m.timestamp)}</span>
                    {m.status && <span>{m.status}</span>}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <small style={{ color: 'var(--tinta-3)' }}>Exportar esta conversa</small>
              <div className="acoes" style={{ marginTop: 6 }}>
                {FORMATOS.map(({ id, nome, icone: Icone }) => (
                  <button key={id} className="botao" disabled={gerando !== null} onClick={() => exportar(id)}>
                    <Icone size={15} /> {gerando === id ? 'Gerando…' : nome}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Fechar</button>
        </div>
      </div>
    </Modal>
  );
}
