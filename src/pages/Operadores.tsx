import { useState } from 'react';
import { KeyRound, Pencil, Plus, UserCheck, UserX } from 'lucide-react';
import { api, dataHora } from '../api';
import type { Departamento, Operador } from '../tipos';
import { Aviso, Campo, Etiqueta, Modal, Topo, iniciais, useCarregar } from '../components/ui';
import { CampoSenha } from '../components/Campos';
import { useOrdenacao } from '../components/Ordenacao';
import { emailEstritoValido, nomeDePessoaValido } from '../mascaras';

export function Operadores() {
  const todos = useCarregar(() => api<Operador[]>('/operators'));
  const departamentos = useCarregar(() => api<Departamento[]>('/departments'));
  const nomeDe = (id: string) => departamentos.dados?.find((d) => d.id === id)?.name ?? '?';

  const operadores = { ...todos, dados: todos.dados?.filter((o) => !o.owner) ?? null };
  const [novo, setNovo] = useState(false);
  const [senhaDe, setSenhaDe] = useState<Operador | null>(null);
  const [editando, setEditando] = useState<Operador | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const ativos = operadores.dados?.filter((o) => o.active).length ?? 0;
  const { ordenados, Th } = useOrdenacao(operadores.dados, {
    operador: (o) => o.name,
    email: (o) => o.email,
    departamentos: (o) => (o.departmentIds ?? []).map(nomeDe).join(', '),
    desde: (o) => o.createdAt,
    situacao: (o) => o.active,
  });

  const alternar = async (o: Operador) => {
    setErro(null);
    try {
      await api(`/operators/${o.id}`, { metodo: 'PUT', corpo: { name: o.name, active: !o.active } });
      setOk(`${o.name} ${o.active ? 'desativado: não consegue mais entrar' : 'reativado'}.`);
      todos.recarregar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  return (
    <>
      <Topo titulo="Operadores" subtitulo={`Cada operador entra com o próprio e-mail e senha e atende as conversas da workspace. ${ativos} ativo(s).`}>
        <button className="botao primario" onClick={() => setNovo(true)}><Plus size={16} /> Novo operador</button>
      </Topo>
      <div className="pagina">
        <Aviso tipo="ok">{ok}</Aviso>
        <Aviso>{erro ?? operadores.erro}</Aviso>
        <div className="cartao tabela-rolagem">
          <table className="tabela">
            <thead><tr><Th coluna="operador">Operador</Th><Th coluna="email">Login (e-mail)</Th><Th coluna="departamentos">Departamentos</Th><Th coluna="desde">Desde</Th><Th coluna="situacao">Situação</Th><th></th></tr></thead>
            <tbody>
              {ordenados.map((o) => (
                <tr key={o.id}>
                  <td><span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><span className="avatar" style={{ width: 32, height: 32, fontSize: 12 }}>{iniciais(o.name)}</span>{o.name}</span></td>
                  <td>{o.email}</td>
                  <td><div className="acoes" style={{ gap: 4 }}>{(o.departmentIds ?? []).length === 0 ? <span style={{ color: 'var(--tinta-3)' }}>Nenhum</span> : (o.departmentIds ?? []).map((id) => <Etiqueta key={id} nome={nomeDe(id)} />)}</div></td>
                  <td>{dataHora(o.createdAt)}</td>
                  <td>{o.active ? <span className="selo verde">Ativo</span> : <span className="selo vermelho">Desativado</span>}</td>
                  <td>
                    <div className="acoes" style={{ justifyContent: 'flex-end' }}>
                      <button className="botao pequeno" onClick={() => setEditando(o)}><Pencil size={15} /> Editar</button>
                      <button className="botao pequeno" onClick={() => setSenhaDe(o)}><KeyRound size={15} /> Nova senha</button>
                      <button className={`botao pequeno${o.active ? ' perigo' : ''}`} onClick={() => alternar(o)}>
                        {o.active ? <><UserX size={15} /> Desativar</> : <><UserCheck size={15} /> Reativar</>}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {operadores.dados?.length === 0 && <div className="vazio">Nenhum operador ainda. Cadastre a sua equipe de atendimento.</div>}
        </div>
      </div>
      {novo && <NovoOperador departamentos={departamentos.dados ?? []} aoFechar={() => setNovo(false)} aoSalvar={(n) => { setNovo(false); setOk(`${n} cadastrado. Envie o e-mail e a senha para ele entrar.`); todos.recarregar(); }} />}
      {editando && <EditarOperador departamentos={departamentos.dados ?? []} operador={editando} aoFechar={() => setEditando(null)} aoSalvar={(n) => { setEditando(null); setOk(`Dados de ${n} atualizados.`); todos.recarregar(); }} />}
      {senhaDe && <NovaSenha operador={senhaDe} aoFechar={() => setSenhaDe(null)} aoSalvar={() => { setOk(`Senha de ${senhaDe.name} redefinida.`); setSenhaDe(null); }} />}
    </>
  );
}

function NovoOperador({ departamentos, aoFechar, aoSalvar }: { departamentos: Departamento[]; aoFechar: () => void; aoSalvar: (nome: string) => void }) {
  const [setores, setSetores] = useState<string[]>([]);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const salvar = async () => {
    setErro(null);
    try {
      await api('/operators', { corpo: { name: nome, email, password: senha, departmentIds: setores } });
      aoSalvar(nome);
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  return (
    <Modal titulo="Novo operador" aoFechar={aoFechar}>
      <div className="formulario">
        <Campo rotulo="Nome" dica="Só letras, números, espaço, apóstrofo, ponto e hífen."><input className="entrada" value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} /></Campo>
        <Campo rotulo="E-mail (login)" dica="Use um e-mail completo, como nome@empresa.com. Único dentro da empresa."><input className="entrada" type="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} /></Campo>
        <Campo rotulo="Senha inicial" dica="Mínimo de 8 caracteres, com letras e números."><CampoSenha valor={senha} aoMudar={setSenha} autoComplete="new-password" /></Campo>
        <Campo rotulo="Departamentos" ajuda="O operador só vê e atende as conversas dos departamentos marcados aqui." dica="Em quais departamentos o operador atua. Pode marcar mais de um.">
          <SeletorDeDepartamentos departamentos={departamentos} valor={setores} aoMudar={setSetores} />
        </Campo>
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={salvar} disabled={!nomeDePessoaValido(nome) || !emailEstritoValido(email) || !senha}>Cadastrar</button>
        </div>
      </div>
    </Modal>
  );
}

function NovaSenha({ operador, aoFechar, aoSalvar }: { operador: Operador; aoFechar: () => void; aoSalvar: () => void }) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const salvar = async () => {
    setErro(null);
    try {
      await api(`/operators/${operador.id}/password`, { metodo: 'PUT', corpo: { password: senha } });
      aoSalvar();
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  return (
    <Modal titulo={`Nova senha · ${operador.name}`} aoFechar={aoFechar}>
      <div className="formulario">
        <CampoSenha valor={senha} aoMudar={setSenha} autoComplete="new-password" />
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={salvar} disabled={!senha}>Salvar</button>
        </div>
      </div>
    </Modal>
  );
}

function EditarOperador({ departamentos, operador, aoFechar, aoSalvar }: { departamentos: Departamento[]; operador: Operador; aoFechar: () => void; aoSalvar: (nome: string) => void }) {
  const [setores, setSetores] = useState<string[]>(operador.departmentIds ?? []);
  const [nome, setNome] = useState(operador.name);
  const [email, setEmail] = useState(operador.email);
  const [erro, setErro] = useState<string | null>(null);
  const salvar = async () => {
    setErro(null);
    try {
      await api(`/operators/${operador.id}`, { metodo: 'PUT', corpo: { name: nome, email, active: operador.active, departmentIds: setores } });
      aoSalvar(nome);
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  return (
    <Modal titulo={`Editar · ${operador.name}`} aoFechar={aoFechar}>
      <div className="formulario">
        <Campo rotulo="Nome" dica="Só letras, números, espaço, apóstrofo, ponto e hífen."><input className="entrada" value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} /></Campo>
        <Campo rotulo="E-mail (login)" dica="Único dentro da empresa. Depois de trocar, o operador entra com o novo e-mail."><input className="entrada" type="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} /></Campo>
        <Campo rotulo="Departamentos" ajuda="O operador só vê e atende as conversas dos departamentos marcados aqui." dica="Em quais departamentos o operador atua. Pode marcar mais de um.">
          <SeletorDeDepartamentos departamentos={departamentos} valor={setores} aoMudar={setSetores} />
        </Campo>
        <Aviso>{erro}</Aviso>
        <div className="acoes" style={{ justifyContent: 'flex-end' }}>
          <button className="botao" onClick={aoFechar}>Cancelar</button>
          <button className="botao primario" onClick={salvar} disabled={!nomeDePessoaValido(nome) || !emailEstritoValido(email)}>Salvar</button>
        </div>
      </div>
    </Modal>
  );
}

function SeletorDeDepartamentos({ departamentos, valor, aoMudar }: { departamentos: Departamento[]; valor: string[]; aoMudar: (v: string[]) => void }) {
  if (departamentos.length === 0) return <small style={{ color: 'var(--tinta-3)' }}>Nenhum departamento cadastrado. Crie em Departamentos e URA.</small>;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: '6px 12px' }}>
      {departamentos.map((d) => (
        <label key={d.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="checkbox" checked={valor.includes(d.id)}
                 onChange={(e) => aoMudar(e.target.checked ? [...valor, d.id] : valor.filter((x) => x !== d.id))} />
          {d.name}{d.active ? '' : ' (inativo)'}
        </label>
      ))}
    </div>
  );
}
