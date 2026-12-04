# Lixeira, Inatividade e Preservação de Auditoria

Documentação técnica e funcional das regras de ciclo de vida, elegibilidade para a Lixeira, restauração e bloqueio de limpeza de histórico (`ChatApiController`).

---

## 1. Para que serve / Por que existe

Como o GIO Empresas é um canal institucional ligado a processos SEI e contratos públicos, **conversas ativas com histórico não podem ser apagadas arbitrariamente**. A Lixeira existe apenas para higienizar atendimentos já encerrados, sem movimentação prolongada ou abertos sem mensagens reais — sempre sob controle exclusivo do Administrador do Sistema.

---

## 2. Regras de Negócio

### 2.1 Elegibilidade para Mover para a Lixeira (`evaluateTrashEligibility`)
Constante `ChatApiController::INACTIVE_CONVERSATION_DAYS = 7`.

Uma conversa só pode ser movida para a Lixeira (`can_move_to_trash = true`) quando atende a **pelo menos um** dos critérios abaixo:
1. **Conversa sem mensagens reais:** não possui nenhuma mensagem com `user_id != 0` (ou seja, apenas mensagens automáticas de sistema).
   - `reason`: `"Conversa sem mensagens"`
2. **Chat concluído:** `status === 'concluido'`.
   - `reason`: `"Chat inativo (concluído)"`
3. **Inativo há 7 dias ou mais:** a última atividade (data da última mensagem, ou `updated_at`, ou `created_at`) é menor ou igual a `now()->subDays(7)`.
   - `reason`: `"Chat inativo (sem movimentação há mais de 7 dias)"`

Se não atender a nenhum critério, `DELETE /api/v1/chat/conversations/{id}` é bloqueado com **`422 Unprocessable Entity`**.

### 2.2 Perfis Autorizados
- **Mover para a Lixeira (`DELETE .../conversations/{id}`):** exclusivo para **Administrador do Sistema** ativo (`isAdmin()`). Demais perfis recebem `403 Forbidden`.
- **Visualizar Lixeira (`status=lixeira`):** exclusivo para **Admin**. Para outros perfis, a consulta retorna array vazio e `counts.lixeira = 0`.
- **Restaurar da Lixeira (`POST .../restore`):** exclusivo para **Admin** (`403` para demais). Restaura `deleted_at = null` mantendo o setor e status originais.
- **Excluir Permanentemente (`DELETE .../permanent`):** exclusivo para **Admin** (`403` para demais). Atua apenas sobre registros já na Lixeira (`onlyTrashed()`), removendo `message_attachments`, `messages` (`forceDelete`), `conversation_participants` e a `conversation` (`forceDelete`).

### 2.3 Desativação da Limpeza de Histórico (`clear` / `clearAll`)
Os endpoints `POST /api/v1/chat/conversations/{id}/clear` e `POST /api/v1/chat/conversations/clear` existem na rota, mas retornam **`403 Forbidden`** para **todos** os perfis (incluindo Admin), com `can_clear_conversation = false` e `can_clear_all = false` em `permissions`, para garantir a integridade da trilha de auditoria SEIOP.
