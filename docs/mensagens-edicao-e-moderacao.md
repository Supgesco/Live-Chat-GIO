# Mensagens, Edição, Moderação e Anexos

Documentação técnica e funcional do envio de mensagens, janela de edição/exclusão com pausa, filtro de moderação, controle de leitura e anexos (`ChatApiController` e `ContentModerationService`).

---

## 1. Para que serve / Por que existe

Garantir comunicação formal, rastreável e segura entre empresas e servidores da SEIOP, permitindo correções rápidas logo após o envio (30 segundos) sem comprometer a integridade histórica do atendimento após esse prazo.

---

## 2. Regras de Negócio de Mensagens

### 2.1 Identidade do Remetente (`user_id` na tabela `messages`)
| `user_id` | Papel | Origem | Pode ser editada/excluída? |
| :--- | :--- | :--- | :--- |
| `0` | Sistema / Auditoria SEIOP | Abertura, encaminhamento, conclusão | **Nunca** (`403 Forbidden`) |
| `1` | Atendente (`SUBFISCO`, `FINANCAS`, etc.) | Servidores / Admin | Sim, pelo lado servidor dentro de 30s |
| `999` | Empresa Contratada | Perfil `empresa` | Sim, pelo lado empresa dentro de 30s |

- Perfis `auditor` e `consulta` (`isReadOnly()`) não podem enviar, editar ou excluir mensagens (`403 Forbidden`).
- Conversas com `status = 'concluido'` bloqueiam envio, edição e exclusão (`422 Unprocessable Entity`).

### 2.2 Janela de Edição e Exclusão de 30 Segundos (com Pausa)
Constante `ChatApiController::MESSAGE_EDIT_WINDOW_SECONDS = 30`.

1. **Prazo Base:** o remetente só pode editar (`PATCH`) ou excluir (`DELETE`) sua própria mensagem dentro de **30 segundos efetivos** a partir de `created_at`.
2. **Pausa do Cronômetro (`start-edit` / `cancel-edit`):**
   - Ao abrir o modo de edição no front-end, o cliente chama `POST .../start-edit`.
   - O back-end grava no `Cache` (`gio_msg_edit_active:{messageId}:{userId}`, TTL 1800s) o timestamp de início e os segundos restantes naquele momento — **pausando** a contagem enquanto o usuário digita.
   - Ao cancelar (`POST .../cancel-edit`) ou salvar (`PATCH`), o tempo gasto em pausa é somado em `gio_msg_edit_paused:{messageId}` (TTL 3600s) e o cronômetro retoma exatamente de onde parou (`effectiveElapsed = rawElapsed - pausedTotal`).
3. **Efeito da Edição e Exclusão:**
   - **Edição:** atualiza `content` e grava `edited_at = now()` (exibindo indicador `is_edited = true`).
   - **Exclusão:** remove os anexos vinculados (`MessageAttachment::where('message_id', ...)->delete()`) e aplica `forceDelete()` na mensagem (não fica rastro de mensagem apagada dentro dos 30s).

### 2.3 Controle de Leitura e Mensagens Não Lidas
- Persistido por `(conversation_id, user_id)` em `conversation_participants` usando `last_read_at` e `last_read_message_id`.
- Ao abrir uma conversa (`GET /api/v1/chat/conversations/{id}?mark_read=1`), o sistema atualiza `last_read_message_id` com o maior `id` de mensagem da conversa.
- O contador `unread_count` considera apenas mensagens posteriores ao `last_read_message_id` (ou `last_read_at`), ignorando mensagens de sistema (`user_id = 0`) e mensagens do próprio lado remetente.

---

## 3. Moderação Invisível de Conteúdo (`ContentModerationService`)

Atua **exclusivamente no back-end** antes de salvar qualquer texto em:
- Abertura de atendimento (`message`, `subject`, `contact_person`)
- Envio e edição de mensagem (`content`)
- Encaminhamento (`reason`)
- Conclusão (`resolution_notes`)

### Como funciona:
- Normaliza acentos e caixa (`mb_strtolower` + mapa ASCII).
- Decodifica *leetspeak* (`@`/`4` → `a`, `3` → `e`, `1`/`!` → `i`, `0` → `o`, `5`/`$` → `s`, `7` → `t`).
- Colapsa letras repetidas (`pooooorra` → `porra`) e detecta separadores entre letras (`p.o.r.r.a`, `f-d-p`, `p o r r a`) e asteriscos (`p*ta`).
- **Preserva tokens puramente numéricos** para evitar falsos positivos em CNPJs, números de contrato e protocolos SEI.
- Quando bloqueado, retorna **HTTP 422** com a mensagem fixa:
  > `"Sua mensagem contém termos inadequados e não pôde ser enviada. Utilize linguagem formal e respeitosa."`
- O dicionário interno nunca é exposto na API nem no front-end.

---

## 4. Anexos

- **Upload:** permitido na abertura (`company-intake`) e no envio de mensagens (`messages`), via campo `attachment` (`multipart/form-data`).
- **Tamanho máximo:** `25600` KB (**25 MB** por arquivo, validação Laravel `file|max:25600`).
- **Armazenamento:** disco `public` em `storage/app/public/chat_attachments/`.
- **Visualização / Download Seguro (`GET /atendimento/anexo/{id}`):**
  - Exige sessão válida (`401` se não autenticado).
  - Exige permissão sobre a conversa dona do anexo via `$ctx->canViewConversation($conversation)` (`403` se de outra empresa/setor).
  - Retorna o arquivo com `Content-Disposition: inline; filename="..."` (`404` se ausente no disco).
