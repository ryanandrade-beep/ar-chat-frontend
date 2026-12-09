import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TREINO } from './api';
const Roteador = TREINO ? HashRouter : BrowserRouter;
import { ProvedorSessao, useSessao } from './sessao';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Cadastro } from './pages/Cadastro';
import { EsqueciSenha } from './pages/EsqueciSenha';
import { Termos } from './pages/Termos';
import { Chat } from './pages/Chat';
import { Campanhas } from './pages/Campanhas';
import { Contatos } from './pages/Contatos';
import { RelatorioAtendimentos, RelatorioCampanhas, RelatorioFaturamento } from './pages/Relatorios';
import { Administradores, Clientes, FilaEnvio } from './pages/Admin';
import { Canal } from './pages/Canal';
import { Operadores } from './pages/Operadores';
import { MinhaConta } from './pages/MinhaConta';
import { Planos } from './pages/Planos';
import { Departamentos } from './pages/Departamentos';
import { Entregas } from './pages/Entregas';
import { Integracoes } from './pages/Integracoes';
import { Auditoria } from './pages/Auditoria';
import { Painel } from './pages/Painel';
import { Assinatura } from './pages/Assinatura';

function Rotas() {
  const { sessao } = useSessao();
  const inicio = sessao?.perfil === 'admin' ? '/admin/clientes' : sessao?.perfil === 'client' ? '/dashboard' : '/chat';

  if (!sessao) {
    return (
      <Routes>
        <Route path="/entrar" element={<Login />} />
        <Route path="/cadastro" element={<Cadastro />} />
        <Route path="/esqueci-senha" element={<EsqueciSenha />} />
        <Route path="/termos" element={<Termos />} />
        <Route path="*" element={<Navigate to="/entrar" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/termos" element={<Termos />} />
      {sessao.perfil !== 'admin' && <Route path="/chat" element={<Chat />} />}
      <Route element={<Layout />}>
        {sessao.perfil === 'operator' && (
          <>
            <Route path="/contatos" element={<Contatos />} />
          </>
        )}
        {sessao.perfil === 'client' && (
          <>
            <Route path="/campanhas" element={<Campanhas />} />
            <Route path="/contatos" element={<Contatos />} />
            <Route path="/operadores" element={<Operadores />} />
            <Route path="/assinatura" element={<Assinatura />} />
            <Route path="/departamentos" element={<Departamentos />} />
            <Route path="/entregas" element={<Entregas />} />
            <Route path="/integracoes" element={<Integracoes />} />
            <Route path="/canal" element={<Canal />} />
            <Route path="/dashboard" element={<Painel />} />
            <Route path="/relatorios/atendimentos" element={<RelatorioAtendimentos />} />
            <Route path="/relatorios/campanhas" element={<RelatorioCampanhas />} />
          </>
        )}
        {sessao.perfil === 'admin' && (
          <>
            <Route path="/admin/clientes" element={<Clientes />} />
            <Route path="/admin/fila" element={<FilaEnvio />} />
            <Route path="/admin/auditoria" element={<Auditoria />} />
            <Route path="/admin/administradores" element={<Administradores />} />
            <Route path="/admin/relatorios/faturamento" element={<RelatorioFaturamento />} />
            <Route path="/admin/relatorios/atendimentos" element={<RelatorioAtendimentos />} />
            <Route path="/admin/relatorios/campanhas" element={<RelatorioCampanhas />} />
            <Route path="/admin/minha-conta" element={<MinhaConta />} />
            <Route path="/admin/planos" element={<Planos />} />
          </>
        )}
      </Route>
      <Route path="*" element={<Navigate to={inicio} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ProvedorSessao>
      <Roteador>
        {TREINO && <div style={{ position: 'fixed', bottom: 10, left: '50%', transform: 'translateX(-50%)', zIndex: 2000, background: '#ffd600', color: '#1a1a1a', padding: '6px 14px', borderRadius: 99, font: '600 12px system-ui', boxShadow: '0 2px 8px rgba(0,0,0,.3)', pointerEvents: 'none' }}>Modo treino · dados fictícios · nada é salvo</div>}
        <Rotas />
      </Roteador>
    </ProvedorSessao>
  );
}
