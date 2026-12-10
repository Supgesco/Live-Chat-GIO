# Fluxo de Atendimento e Encaminhamento Setorial

Documentação técnica e funcional do ciclo de vida dos atendimentos (`conversations`) entre empresas contratadas e setores da SEIOP.

---

## 1. Para que serve / Por que existe

Substituir tratativas informais sobre obras e contratos por um canal único com **protocolo**, **triagem obrigatória na SUBFISCO**, **encaminhamento setorial auditado** e **Memorando Oficial SEIOP** para impressão.

### Setores Oficiais (`ChatApiController::SECTORS`)
| Chave (`id`) | Nome | Sigla | Responsabilidade |
| :--- | :--- | :--- | :--- |
| `subfisco` | SUBFISCO | `SUBFISCO` | Porta de entrada obrigatória de empresas. Triagem de fiscalização e canteiro. |
| `financas` | Setor de Finanças | `SUBFIN / GioFin` | Saldo de empenho, faturamento de medições, pagamentos, liquidação e SIAFE. |
| `projetos` | Projetos e Prazos | `SUBPROJ` | Projetos executivos, termos aditivos de prazo e compatibilização técnica. |
| `juridico` | Assessoria Jurídica e Convênios | `ASJUR` | Minutas contratuais, reajustes, TAC e pareceres jurídicos. |
| `protocolo` | Protocolo e Cadastro | `PROTOCOLO` | Credenciamento, certidões e processos SEI. |

---

## 2. Ciclo de Vida e Regras de Negócio

### 2.1 Abertura do Atendimento (`companyIntake`)
- **Quem pode abrir:** `admin`, `subfisco` (não consulta) e `empresa` ativa (`canOpenChat()`). Perfis exclusivamente setoriais (`financas`, `projetos`, `juridico`, `protocolo`) e `auditor` recebem `403 Forbidden`.
- **Estado Inicial:** toda conversa nasce com:
  - `current_sector = 'subfisco'`
  - `status = 'triagem_subfisco'`
  - `type = 'obra'` (se `obra_id` informado) ou `'direta'`
  - `protocol = 'EMP-' . date('Y') . '-' . 5 dígitos aleatórios` (único na tabela `conversations`)
  - `forwarding_history = []`
- **Mensagem Automática de Sistema (`user_id = 0`):** ao criar a conversa, o servidor grava uma primeira mensagem institucional informando a geração do protocolo e o recebimento pela SUBFISCO, seguida pela mensagem inicial do solicitante (com anexo opcional).

### 2.2 Encaminhamento entre Setores (`forwardSector`)
- **Quem pode encaminhar:** `admin`, `subfisco` e `setor` (desde que não seja somente leitura). Bloqueado para `empresa` (`403 Forbidden`).
- **Setores válidos:** `subfisco`, `financas`, `projetos`, `juridico`, `protocolo`.
- **Motivo obrigatório (`reason`):** até 1000 caracteres, validado pelo filtro de moderação (`422` se ofensivo).
- **Trilha de Auditoria:**
  1. Adiciona um registro em `conversations.forwarding_history`:
     ```json
     {
       "id": "enc-{timestamp}",
       "from_sector": "SUBFISCO",
       "to_sector": "financas",
       "date_time": "04/12/2026 10:15",
       "attendant_name": "Atendente SUBFISCO",
       "reason": "Motivo informado"
     }
     ```
  2. Atualiza `current_sector` para o setor destino e `status` para `'encaminhado'`.
  3. Grava uma mensagem de auditoria (`user_id = 0`, `author_role = 'Auditoria SEIOP'`) na linha do tempo do chat.
- **Visibilidade do Motivo (`canViewForwardingReason`):** o motivo/justificativa do encaminhamento (`reason` em `forwarding_history` e linha `Motivo: ...` na mensagem de auditoria e em `last_message`) é exibido **exclusivamente** para **Administradores do Sistema** e para o **setor responsável pelo destino** da transferência. Empresas, perfis somente leitura e demais setores visualizam apenas o registro de transferência entre setores, sem acesso ao motivo interno.
- **Visibilidade da Empresa:** após o encaminhamento, a empresa continua acompanhando o mesmo atendimento (`gio_empresa_id` permanece vinculado), porém o atendimento passa a aparecer na fila do setor destino.

### 2.3 Agendamento de Vistoria Técnica (`ModalAgendarVistoria`)
- Disponível no front-end para perfis internos com `can_reply` (`admin`, `subfisco`, `setor`).
- Envia uma mensagem formatada no chat (via `POST /api/v1/chat/conversations/{id}/messages`) com tipo de vistoria/reunião, data, horário, local e orientações.

### 2.4 Conclusão com Fase de Encerramento e Memorando Oficial (`closeTicket` / `PrintMemoSeiop`)
- **Quem pode concluir:** `admin`, `subfisco` e `setor` (não somente leitura). Bloqueado para `empresa` (`403`).
- Atualiza `status = 'concluido'` e `conclusion_status` com uma das fases oficiais (`ChatApiController::CONCLUSION_STATUSES`):
  - `concluido_sucesso` (**Concluído com Sucesso** — padrão, verde)
  - `semi_concluido` (**Semi-concluído** — âmbar)
  - `nao_concluido` (**Não Concluído** — vermelho)
  - `encerrado_inatividade` (**Encerrado por Inatividade** — cinza ardósia)
  - `cancelado` (**Cancelado / Desistência** — rosa escuro)
- Grava mensagem de auditoria (`user_id = 0`) registrando a fase escolhida e o despacho final (`resolution_notes`, ou texto padrão caso omitido).
- Conversas concluídas vão para a aba **Chats Concluídos** (com filtro por fase de conclusão), ficam bloqueadas para novas mensagens ou edições (`422`) e tornam-se elegíveis para a **Lixeira** (somente Admin).
- **Memorando Oficial SEIOP (`web/src/components/PrintMemoSeiop.tsx`):** layout exclusivo de impressão (`@media print`) exibindo cabeçalho oficial do Governo RJ / SEIOP / SUBFISCO, dados da empresa/CNPJ/contrato/nº automático, status de conclusão, histórico de encaminhamentos e transcrição completa das mensagens.
