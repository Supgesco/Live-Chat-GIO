# Contrato de API REST v1 — GIO Empresas

Documentação completa dos endpoints, parâmetros, payloads e códigos de resposta HTTP do back-end Laravel (`api/routes/api.php` e `api/routes/web.php`).

Todas as rotas `/api/v1/*` e `/atendimento/anexo/{id}` exigem sessão válida do GIO via:
- `Authorization: Bearer {token}` (token Sanctum emitido pelo portal base do GIO), **ou**
- Simulação local ativa (`GIO_ACCESS_SIMULATION=true` no `api/.env`) com headers `X-GIO-Sim-Profile` e `X-GIO-Sim-Empresa-Id` (ou query params equivalentes no download de anexos).

Sem autenticação válida, os endpoints `/api/v1/*` retornam **`401 Unauthorized`**:
```json
{
  "message": "Sessão do GIO necessária. Acesse o GIO Empresas a partir do site base do GIO.",
  "login_url": "https://subtsi.obras.rj.gov.br/login"
}
```

---

## 0. Autenticação de Empresas (`/api/v1/auth/company`)

- **`POST /api/v1/auth/company/login`** *(throttle 12/min)*:
  - Body: `{ "identifier": "CNPJ ou e-mail", "password": "string", "remember": true|false }`
  - Sucesso: `200 OK` → `{ "token": "gioemp_...", "expires_at": "...", "empresa": { "id_empresa", "nome_empresa", "cnpj", "email", "contact_name" } }`
  - Falha: `401 Unauthorized` (credenciais inválidas) || `403 Forbidden` (conta inativa) || `422 Unprocessable Entity`
- **`POST /api/v1/auth/company/first-access/request-token`** *(Primeiro acesso — Etapa 1, throttle 6/min)*:
  - Body: `{ "cnpj": "14 dígitos", "email": "string" }`
  - Valida o CNPJ em modo somente leitura na tabela `empresa` do GIO (`db_sgo_homo`), grava um código numérico de 6 dígitos (hash SHA-256, validade 15 min, uso único) em `company_first_access_tokens` e dispara e-mail oficial pelo remetente **`giosuporte@obras.rj.gov.br`**.
  - Sucesso: `200 OK` → `{ "sent": true, "sender": "giosuporte@obras.rj.gov.br", "email", "empresa": { "id_empresa", "nome_empresa", "cnpj" }, "expires_in_minutes": 15, "resend_cooldown_seconds": 60 }`
  - Falha: `422 Unprocessable Entity` (CNPJ não cadastrado / já ativado / validação) || `503 Service Unavailable`
- **`POST /api/v1/auth/company/first-access/complete`** *(e alias `POST /api/v1/auth/company/register` — Etapa 2, throttle 10/min)*:
  - Body: `{ "cnpj": "14 dígitos", "email": "string", "token": "6 dígitos", "password": "mín. 8 caracteres, 1 maiúscula, 1 minúscula, 1 número e 1 caractere especial", "password_confirmation": "igual" }`
  - Valida o código de 6 dígitos (máx. 5 tentativas, expiração 15 min, uso único), grava credencial em `company_accounts` (local), dispara e-mail de boas-vindas de forma **não-bloqueante** com persistência/reenvio em `fila_emails` (compatível com **Zimbra SOAP API** via `MAIL_MAILER=zimbra`) e emite token `gioemp_`.
  - Sucesso: `201 Created` → `{ "token", "expires_at", "empresa" }`
  - Falha: `422 Unprocessable Entity` (código ausente/inválido/expirado/já utilizado ou validação)
- **`POST /api/v1/auth/company/forgot-password/request-token`** *(Esqueceu sua senha — Etapa 1, throttle 6/min)*:
  - Body: `{ "identifier": "CNPJ ou e-mail corporativo cadastrado" }`
  - Localiza a conta em `company_accounts`, grava um código numérico de 6 dígitos (hash SHA-256, validade 15 min, uso único) em `company_password_reset_tokens` e envia e-mail oficial por **`giosuporte@obras.rj.gov.br`** para o e-mail corporativo já cadastrado.
  - Sucesso: `200 OK` → `{ "sent": true, "sender": "giosuporte@obras.rj.gov.br", "email_masked", "empresa": { "id_empresa", "nome_empresa", "cnpj" }, "expires_in_minutes": 15, "resend_cooldown_seconds": 60 }`
  - Falha: `422 Unprocessable Entity` (conta não localizada) || `403 Forbidden` (conta inativa) || `503 Service Unavailable`
- **`POST /api/v1/auth/company/forgot-password/verify-token`** *(Esqueceu sua senha — Etapa 2, throttle 10/min)*:
  - Body: `{ "identifier": "CNPJ ou e-mail", "token": "6 dígitos" }`
  - Valida o código (máx. 5 tentativas, expiração 15 min) e emite um `reset_ticket` temporário (`giorst_...`, validade 15 min) liberando a aba de alteração de senha.
  - Sucesso: `200 OK` → `{ "verified": true, "reset_ticket": "giorst_...", "expires_in_minutes": 15, "email_masked", "empresa" }`
- **`POST /api/v1/auth/company/forgot-password/reset`** *(Esqueceu sua senha — Etapa 3, throttle 10/min)*:
  - Body: `{ "reset_ticket": "giorst_...", "password": "mín. 8 caracteres, 1 maiúscula, 1 minúscula, 1 número e 1 caractere especial", "password_confirmation": "igual" }`
  - Atualiza a senha em `company_accounts`, invalida o ticket e revoga todas as sessões `gioemp_` anteriores da empresa.
  - Sucesso: `200 OK` → `{ "reset": true, "message", "empresa" }`
- **`POST /api/v1/auth/company/logout`**:
  - Revoga o token `gioemp_` ativo em `company_sessions` e retorna `200 OK` → `{ "logged_out": true }`.

---

## 1. Atendimento e Conversas (`/api/v1/chat`)

### 1.1 `GET /api/v1/chat/bootstrap`
Carrega o estado inicial consolidado da SPA (contexto de acesso, permissões, lista de conversas, contadores por setor/status, catálogo de setores, resumo do GIO e apps do ecossistema autorizados).

- **Query params (opcionais):**
  - `setor`: `todos` (default) | `subfisco` | `financas` | `projetos` | `juridico` | `protocolo`
  - `busca`: string (filtra por título, protocolo, processo SEI, município, CNPJ ou conteúdo de mensagem)
  - `status`: `ativos` (default) | `aguardando` | `nao_lidas` | `concluidos` | `lixeira` | `todos`
- **Sucesso:** `200 OK`
- **Falha:** `401 Unauthorized`

### 1.2 `GET /api/v1/chat/conversations`
Lista conversas filtradas pelo escopo do usuário autenticado.

- **Query params:** `setor`, `busca`, `status` (mesmos de `/bootstrap`).
- **Sucesso:** `200 OK` → `{ "conversations": [...], "counts": {...} }`
- **Falha:** `401 Unauthorized`

### 1.2.1 `GET /api/v1/chat/history-analytics`
Retorna os indicadores, a lista dedicada de **Conversas Encaminhadas** (`encaminhadas`) e a linha do tempo do painel **Histórico de Atendimentos** (unificado na aba **Atendimento Online**), aplicando estritamente o isolamento de empresa e setor do usuário autenticado:
- **Cada setor** (`SUBFISCO`, `Finanças`, `Projetos`, `Jurídico`, `Protocolo`) visualiza na fila ativa apenas o próprio setor e, no histórico, apenas seus chats (em andamento, concluídos/encerrados) **+** conversas que o próprio setor encaminhou para outros setores em modo **somente leitura** (`forwarded_out_history: true`, `read_only_for_viewer: true`).

- **Query params (opcionais):**
  - `mode`: `ativos` | `concluidos` | `todos` (padrão — unifica em andamento, concluídos e, para Admin, excluídos na lixeira)
- **Sucesso:** `200 OK` → `{ "mode", "kpis": { "total", "ativos", "aguardando", "nao_lidas", "concluidos", "excluidos", "encaminhadas_total", "encaminhados_outros_setores", "empresas_distintas" }, "por_setor": [...], "por_conclusao": [...], "recentes": [...], "encaminhadas": [...] }`
- **Falha:** `401 Unauthorized`

### 1.3 `GET /api/v1/chat/conversations/{id}`
Retorna detalhes de uma conversa e todas as suas mensagens (em ordem cronológica) com anexos. Para conversas encaminhadas pelo próprio setor para outro setor, a consulta é permitida em modo **somente leitura** (`forwarded_out_history: true`, `read_only_for_viewer: true`), sendo bloqueada (`403 Forbidden`) em ações de escrita (`messages`, `forward`, `close`).

- **Query params:** `mark_read` (`1` ou `0`, default `1`; se `1` e não estiver na lixeira, marca mensagens como lidas para o usuário atual).
- **Sucesso:** `200 OK` → `{ "conversation": {...}, "messages": [...], "counts": {...} }`
- **Falha:** `401` || `403 Forbidden` (fora do escopo da empresa/setor) || `404 Not Found`

### 1.4 `POST /api/v1/chat/company-intake`
Abre um novo atendimento na porta de entrada única (**SUBFISCO**), gera protocolo `EMP-YYYY-NNNNN`, cria mensagem automática de sistema (`user_id = 0`) e grava a mensagem inicial (com anexo opcional).

- **Autorização:** `admin`, `subfisco` (não consulta) ou `empresa` ativa (`403` para perfis setoriais/auditor/consulta).
- **Content-Type:** `multipart/form-data` ou `application/json`
- **Campos de Entrada:**
  - `message` (`string`, obrigatório, máx. 5000)
  - `obra_id` (`integer`, opcional; se perfil `empresa`, deve pertencer à empresa)
  - `processo_sei` (`string`, opcional, máx. 160)
  - `municipio` (`string`, opcional, máx. 120)
  - `contact_person` (`string`, opcional, máx. 150)
  - `subject` (`string`, opcional, máx. 200)
  - `attachment` (`file`, opcional, máx. 25600 KB / 25 MB)
  - `company_name` (`string`, obrigatório apenas quando `canOpenForAnyCompany() === true`, máx. 255)
  - `gio_empresa_id` (`integer`, opcional, ignorado quando `empresa`)
  - `cnpj` (`string`, opcional, máx. 30, ignorado quando `empresa`)
- **Sucesso:** `201 Created` → `{ "conversation": {...}, "messages": [...], "counts": {...} }`
- **Falha:** `401` || `403` || `422 Unprocessable Entity` (validação ou bloqueio de moderação)

### 1.5 `POST /api/v1/chat/conversations/{id}/messages`
Envia uma nova mensagem (texto e/ou anexo) em um atendimento aberto.

- **Autorização:** usuário com `canReply()` e acesso à conversa (`403` para somente leitura ou fora de escopo).
- **Regra:** bloqueado se `conversation.status === 'concluido'` (`422`).
- **Campos de Entrada (`multipart/form-data`):**
  - `content` (`string`, opcional se houver `attachment`, máx. 5000)
  - `attachment` (`file`, opcional, máx. 25600 KB / 25 MB)
  - `as_company` (`boolean`, opcional — ignorado para identidade; o servidor força o papel real da sessão)
- **Sucesso:** `201 Created` → `{ "message": {...}, "conversation": {...} }`
- **Falha:** `401` || `403` || `404` || `422` (atendimento concluído, vazio ou bloqueio de moderação)

### 1.6 Edição e Exclusão de Mensagens (Janela de 30s)
Requer autoria da mensagem (`user_id = 999` para empresa, `1` para servidor; mensagens `0` de auditoria são imutáveis) e prazo restante > 0.

- **`POST /api/v1/chat/conversations/{id}/messages/{messageId}/start-edit`**
  - Pausa o cronômetro de 30s no cache.
  - **Sucesso:** `200 OK` → `{ "editing": true, "message_id": int, "remaining_seconds": int }`
- **`POST /api/v1/chat/conversations/{id}/messages/{messageId}/cancel-edit`**
  - Cancela a edição e retoma o cronômetro.
  - **Sucesso:** `200 OK` → `{ "editing": false, "message_id": int, "remaining_seconds": int }`
- **`PATCH /api/v1/chat/conversations/{id}/messages/{messageId}`**
  - Body: `{ "content": "novo texto" }` (obrigatório, máx. 5000, passa pela moderação).
  - **Sucesso:** `200 OK` → `{ "message": {...}, "conversation": {...}, "counts": {...} }`
- **`DELETE /api/v1/chat/conversations/{id}/messages/{messageId}`**
  - Exclui permanentemente a mensagem e seus anexos dentro da janela de 30s.
  - **Sucesso:** `200 OK` → `{ "deleted": true, "message_id": int, "conversation": {...}, "counts": {...} }`
- **Falhas comuns:** `401` || `403` || `404` || `422` (prazo de 30s expirado, conversa concluída ou moderação)

### 1.7 `POST /api/v1/chat/conversations/{id}/forward`
Encaminha o atendimento para outro setor da SEIOP e registra trilha de auditoria.

- **Autorização:** `admin`, `subfisco` ou `setor` (não somente leitura). Bloqueado para `empresa` (`403`).
- **Body:**
  - `target_sector`: obrigatório, um de `subfisco`, `financas`, `projetos`, `juridico`, `protocolo`
  - `reason`: obrigatório, `string`, máx. 1000 (passa pela moderação)
- **Sucesso:** `200 OK` → `{ "conversation": {...}, "audit_message": {...}, "counts": {...} }`
- **Falha:** `401` || `403` || `404` || `422`

### 1.8 `POST /api/v1/chat/conversations/{id}/close`
Conclui o atendimento (`status = 'concluido'`) com fase de conclusão (`conclusion_status`) e grava despacho final de auditoria.

- **Autorização:** `admin`, `subfisco` ou `setor` (não somente leitura). Bloqueado para `empresa` (`403`).
- **Body:**
  - `conclusion_status`: opcional (padrão `concluido_sucesso`), um de `concluido_sucesso`, `semi_concluido`, `nao_concluido`, `encerrado_inatividade`, `cancelado`
  - `resolution_notes`: string opcional, máx. 1000
- **Sucesso:** `200 OK` → `{ "conversation": {...}, "audit_message": {...}, "counts": {...} }`
- **Falha:** `401` || `403` || `404` || `422`

### 1.9 Lixeira e Limpeza
- **`DELETE /api/v1/chat/conversations/{id}`** *(Admin)*: Move conversa elegível (sem mensagens, concluída ou >= 7 dias inativa) para a Lixeira (`200 OK` ou `422`).
- **`POST /api/v1/chat/conversations/{id}/restore`** *(Admin)*: Restaura conversa da Lixeira (`200 OK`).
- **`DELETE /api/v1/chat/conversations/{id}/permanent`**: Desativado intencionalmente — sempre retorna **`403 Forbidden`** para preservar o histórico oficial.
- **`POST /api/v1/chat/conversations/{id}/clear`** e **`POST /api/v1/chat/conversations/clear`**: Desativados intencionalmente — sempre retornam **`403 Forbidden`**.

---

## 2. Integração GIO (`/api/v1/gio`)

- **`GET /api/v1/gio/status`**: Força atualização do status de conexão com PostgreSQL/API do GIO e retorna `{ "access", "gio", "ecosystem_apps" }` (`200 OK`).
- **`GET /api/v1/gio/companies/dashboard`**: Retorna o painel analítico consolidado da aba **Empresas do GIO** combinando dados somente leitura do PostgreSQL GIO (empresas contratadas, projetos/obras por fase, contratos vinculados, cobertura de municípios RJ e top 10 empresas) com o histórico de atendimentos em tempo real (ativos, concluídos, por setor, por fase de conclusão e recentes). Restrito a `admin`, `auditor` e `subfisco` (`403` para `empresa` e `setor`).
- **`GET /api/v1/gio/companies`**: Lista paginada de empresas do GIO com filtros por tópico e ordenação. Restrito a `admin`, `auditor` e `subfisco` (`403` para `empresa` e `setor`).
  - **Query params (opcionais):** `q` (busca por razão social, CNPJ ou município), `page`, `per_page` (6 a 500), `municipio` (nome exato do município RJ), `fase` (fase da obra no GIO), `com_obras` (`todos` | `com` | `sem`), `com_contratos` (`todos` | `com` | `sem`), `com_chat` (`todos` | `com` | `ativos` | `concluidos` | `sem`), `setor_chat` (`todos` | `subfisco` | `financas` | `projetos` | `juridico` | `protocolo`), `conclusao_chat` (`todos` | `concluido_sucesso` | `semi_concluido` | `nao_concluido` | `encerrado_inatividade` | `cancelado`), `ordenar` (`obras_desc` | `contratos_desc` | `chats_desc` | `valor_desc` | `nome_asc`).
- **`GET /api/v1/gio/companies/{empresaId}/projects`**: Lista obras/contratos da empresa. Se `empresa`, só aceita o próprio `empresaId` (`403` caso contrário).
- **`GET /api/v1/gio/projects`**: Lista paginada de obras & contratos (`q`, `page`, `per_page` de 5 a 50), com conversa ativa anexada quando existir. Bloqueado para `empresa` (`403`).
- **`GET /api/v1/gio/contracts`**: Busca contratos do GIO (`q`). Bloqueado para `empresa` (`403`).

---

## 3. Anexos (`api/routes/web.php`)

- **`GET /atendimento/anexo/{id}`**: Visualização/download seguro (`inline`). Exige autenticação (`401`) e permissão de visualização da conversa (`403`), retornando `BinaryFileResponse` (`200 OK`) ou `404` se o arquivo não existir no disco.
