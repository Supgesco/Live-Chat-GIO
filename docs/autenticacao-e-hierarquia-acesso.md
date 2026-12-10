# Autenticação e Hierarquia de Acesso

Documentação técnica e funcional da resolução de identidade, controle de acesso e isolamento de dados (`GioAccessService` e `GioAccessContext`).

---

## 1. Para que serve / Por que existe

O GIO Empresas é uma aplicação avulsa do Ecossistema GIO, mas aplica **o mesmo filtro de restrição e hierarquia do portal base (`sgo`)**. O objetivo é garantir que empresas contratadas nunca vejam dados de outras empresas e que servidores internos vejam apenas as filas e obras permitidas ao seu papel.

### Ordem de Resolução da Sessão (`GioAccessService::resolve`)
1. **Login Próprio das Empresas (`Authorization: Bearer gioemp_...`):**
   - Empresas contratadas acessam pela tela de login própria (`/login`, padrão visual oficial do GIO) informando **CNPJ ou e-mail corporativo + senha** (`POST /api/v1/auth/company/login`), ou ativam a senha no **Primeiro acesso** (`POST /api/v1/auth/company/register`, validando o CNPJ em modo somente leitura na tabela `empresa` do banco `db_sgo_homo`).
   - As credenciais e sessões ficam exclusivamente nas tabelas locais `company_accounts` e `company_sessions` (zero escrita no banco do GIO). Tokens `gioemp_` inválidos ou expirados retornam `401 Unauthorized` imediatamente, sem fallback para simulação.
2. **Token Sanctum do Portal Base GIO (`Authorization: Bearer {token}` ou `?token=...`):**
   - No front-end (`web/src/api/chatApi.ts`), `captureRedirectToken()` captura `?token=` na URL de redirecionamento, salva em `sessionStorage` (`token`) e limpa o parâmetro da URL.
   - O back-end valida o token diretamente na tabela `personal_access_tokens` do PostgreSQL do GIO (`db_sgo_homo`, somente leitura) e exige `users.is_active = true`.
   - **Impersonation (`X-Simular-Usuario-Id`):** aceito exclusivamente quando o token real pertence a um `administrador_sistema` ativo (fora de produção).
   - **Fallback API:** se o banco `db_sgo_homo` estiver inacessível, consulta `GET {GIO_API_URL}/eu/acesso` com timeout curto (`GIO_API_TIMEOUT`, máx. 3s).
3. **Simulação Local (`GIO_ACCESS_SIMULATION=true`):**
   - Habilitada apenas em desenvolvimento/homologação quando não há token.
   - Lê os headers `X-GIO-Sim-Profile` e `X-GIO-Sim-Empresa-Id` (ou query params `sim_profile` / `sim_empresa_id` no download de anexos).
4. **Sem Sessão Válida (`GIO_ACCESS_SIMULATION=false` e sem token):**
   - Retorna contexto não autenticado (`authenticated = false`), a API responde `401 Unauthorized` e o front-end exibe automaticamente a tela de login das empresas (`/login`).

---

## 2. Perfis e Regras de Acesso

| Perfil (`profile`) | Origem no GIO | Escopo de Conversas | Permissões Principais |
| :--- | :--- | :--- | :--- |
| **`admin`** | `usuario_papel_global = administrador_sistema` (ativo) | Todas as filas e setores | Acesso irrestrito: abre chat para qualquer empresa, responde, encaminha, conclui, acessa diretório de empresas/obras e gerencia a **Lixeira**. |
| **`auditor`** | `usuario_papel_global = auditor_geral` | Todas as filas e setores | **Somente leitura** (`read_only = true`): visualiza chats, diretório de empresas e obras; bloqueado para enviar, encaminhar ou concluir (`403`). |
| **`subfisco`** | Estrutura/grupo da SUBFISCO | Todas as filas e setores | Porta de entrada: abre chat para qualquer empresa, responde, encaminha para setores, conclui, vê diretório de empresas e obras. Sem acesso à Lixeira. |
| **`setor`** | Grupos setoriais (`financas`, `projetos`, `juridico`, `protocolo`) | Apenas conversas onde `current_sector` está em `allowed_sectors` | Responde, encaminha entre setores, conclui atendimentos e vê obras (não vê diretório de empresas nem abre novos chats). |
| **`empresa`** | Vínculo em `empresa.id_usuario` | **Isolamento estrito:** apenas conversas com `gio_empresa_id === empresaId` | Abre atendimentos apenas para a própria empresa (e obras vinculadas a ela no GIO), envia mensagens/anexos e acompanha histórico. Não encaminha nem conclui. |
| **`consulta`** | `grupo_membro.role = consulta` | Conforme setor/escopo | **Somente leitura** (`read_only = true`): não envia mensagens, não abre chat, não encaminha e não conclui. |

### Regras de Segurança Aplicadas no Servidor
- **Isolamento SQL (`GioAccessContext::applyConversationScope`):** aplicado diretamente nas queries de listagem e busca de atendimentos ativos vinculados a obras.
- **Trava de Empresa na Abertura (`companyIntake`):** quando o usuário é `empresa`, o servidor ignora `gio_empresa_id`, `company_name` e `cnpj` enviados no payload e força os dados da empresa autenticada. Se informar `obra_id`, valida via `projectBelongsToCompany()` se a obra pertence à empresa (`403` caso contrário).
- **Trava de Remetente (`sendMessage`):** empresas sempre gravam `user_id = 999`; servidores sempre gravam `user_id = 1`. O campo `as_company` não permite falsificação de papel.
- **Lixeira Exclusiva de Admin:** `can_delete_inactive_conversation` e `can_view_trash` retornam `true` somente para `isAdmin()`.
- **Restrição ao Portal GIO para Empresas:** o perfil `empresa` não possui acesso ao sistema interno do GIO (`authorized_apps` contém exclusivamente `['empresas']`), não recebe `portal_obra_url` (nem URLs internas de infraestrutura do GIO) nas respostas da API e não visualiza botões de abertura de obras no Portal GIO.
- **Visibilidade de Motivos de Encaminhamento:** o motivo de transferência (`forwarding_history[].reason` e linha `Motivo:` nas mensagens de auditoria) é visível apenas para o setor responsável pelo encaminhamento e para administradores (`admin`); empresas e setores não responsáveis nunca recebem o motivo.
