# A&R Chat — Frontend

Painel web do A&R Chat (React 19 + TypeScript + Vite). Consome a API do backend em `http://localhost:8080`
(altere com a variável `VITE_API_URL`).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/
```

## Telas

| Público | Empresa (cliente) | Administrador |
|---|---|---|
| Entrar (e-mail e senha, ou CPF/CNPJ na demonstração) | Atendimento: abas por status, chat com texto e mídia, prioridade, em espera/retomar/finalizar | Clientes e créditos (crédito, limite, conversão de plano) |
| Criar conta (com aceite dos termos) | Campanhas de marketing (com mídia, público que aceita ofertas) | Canal de atendimento (QR Code ou código no telefone, grupos) |
| Esqueci minha senha (código de 6 dígitos) | Contatos e grupos | Fila de envio · Administradores |
| Termos de Uso e Política de Privacidade (fictícios) | Relatórios: atendimentos e campanhas (CSV) | Relatórios: faturamento, atendimentos e campanhas |

Sem servidor de e-mail, o código de recuperação de senha aparece no log do backend
(`E-mail para ... | A&R Chat – código para redefinir a senha | Seu código é ...`).
