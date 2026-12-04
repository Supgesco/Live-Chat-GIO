# Modelo de Dados — GIO Empresas

Documentação das tabelas locais persistidas no **SQLite** (`api/database/migrations/*`) e das tabelas externas consultadas **somente leitura** no PostgreSQL do GIO (`db_sgo_homo`).

---

## 1. Banco Local (SQLite)

### 1.1 `conversations`
Armazena os atendimentos abertos entre empresas contratadas e a SEIOP.

| Coluna | Tipo | Descrição / Regras |
| :--- | :--- | :--- |
| `id` | `integer` (PK) | Identificador autoincremento |
| `type` | `string` | `'obra'` (vinculado a `obra_id`), `'direta'` ou `'geral'` (default `'direta'`) |
| `title` | `string` | Nome/razão social da empresa contratada |
| `subtitle` | `string\|null` | `"{contact_person} • {subject}"` |
| `description` | `text\|null` | Resumo formatado (`CNPJ \| SEI/Contrato \| Município`) |
| `protocol` | `string\|null` (unique) | Protocolo gerado no formato `EMP-YYYY-NNNNN` |
| `current_sector` | `string` | Setor atual (`subfisco`, `financas`, `projetos`, `juridico`, `protocolo`; default `'subfisco'`) |
| `status` | `string` | `triagem_subfisco` (default), `encaminhado`, `em_atendimento`, `concluido` |
| `obra_id` | `unsignedBigInteger\|null` | Referência lógica a `projetos_seiop.id_obra` no GIO |
| `gio_empresa_id` | `unsignedBigInteger\|null` (index) | Referência lógica a `empresa.id_empresa` no GIO (usado no isolamento de empresa) |
| `cnpj` | `string(30)\|null` | CNPJ formatado da empresa |
| `processo_sei` | `string\|null` | Processo SEI / contrato vinculado |
| `municipio` | `string\|null` | Município da obra |
| `forwarding_history` | `json\|null` | Histórico estruturado de encaminhamentos entre setores |
| `created_at` / `updated_at` | `timestamp` | Timestamps padrão |
| `deleted_at` | `timestamp\|null` | Soft delete (Lixeira) |

### 1.2 `conversation_participants`
Controla o estado de leitura por participante em cada atendimento.

| Coluna | Tipo | Descrição / Regras |
| :--- | :--- | :--- |
| `id` | `integer` (PK) | Identificador autoincremento |
| `conversation_id` | `foreignId` (FK) | `conversations.id` (`ON DELETE CASCADE`) |
| `user_id` | `unsignedBigInteger` | ID do usuário participante; par `(conversation_id, user_id)` é **unique** |
| `role` | `string` | `'admin'` ou `'member'` (default `'member'`) |
| `last_read_at` | `timestamp\|null` | Data/hora da última leitura |
| `last_read_message_id` | `unsignedBigInteger\|null` | ID da última mensagem lida (base para cálculo de `unread_count`) |
| `created_at` / `updated_at` | `timestamp` | Timestamps padrão |

### 1.3 `messages`
Armazena mensagens do chat e registros automáticos de auditoria.

| Coluna | Tipo | Descrição / Regras |
| :--- | :--- | :--- |
| `id` | `integer` (PK) | Identificador autoincremento |
| `conversation_id` | `foreignId` (FK) | `conversations.id` (`ON DELETE CASCADE`) |
| `user_id` | `unsignedBigInteger` | `0` = Sistema/Auditoria SEIOP, `1` = Atendente, `999` = Empresa |
| `author_name` | `string` | Nome exibido do remetente |
| `author_role` | `string\|null` | Papel exibido (ex.: `Empresa Contratada`, `SUBFISCO`, `Auditoria SEIOP`) |
| `content` | `text` | Conteúdo da mensagem |
| `edited_at` | `timestamp\|null` | Preenchido quando editada dentro da janela de 30s |
| `created_at` / `updated_at` | `timestamp` | Timestamps padrão |
| `deleted_at` | `timestamp\|null` | Soft delete (exclusões dentro de 30s usam `forceDelete()`) |

### 1.4 `message_attachments`
Armazena metadados dos arquivos anexados às mensagens (arquivos físicos ficam em `storage/app/public/chat_attachments/`).

| Coluna | Tipo | Descrição / Regras |
| :--- | :--- | :--- |
| `id` | `integer` (PK) | Identificador autoincremento |
| `message_id` | `foreignId` (FK) | `messages.id` (`ON DELETE CASCADE`) |
| `file_name` | `string` | Nome original do arquivo |
| `file_type` | `string` | Extensão do arquivo |
| `file_size` | `string` | Tamanho formatado (ex.: `"142.5 KB"`) |
| `file_path` | `string` | Caminho relativo no disco `public` |
| `created_at` / `updated_at` | `timestamp` | Timestamps padrão |

---

## 2. Banco Externo GIO (`db_sgo_homo` — Somente Leitura)

O GIO Empresas **não cria nem altera** tabelas no PostgreSQL do GIO; apenas lê:
- **Autenticação e Permissões:** `personal_access_tokens`, `users`, `usuario_papel_global`, `role`, `estrutura`, `grupo`, `grupo_membro`, `grupo_aplicacao`, `membro_bloqueio`, `aplicacao`.
- **Domínio de Obras e Empresas:** `empresa`, `projetos_seiop`, `projeto_contrato`, `municipio`, `fases`.
