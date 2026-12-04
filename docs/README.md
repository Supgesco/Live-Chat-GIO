# GIO Empresas — Documentação Técnica e Regras de Negócio

Documentação modular do sistema **GIO Empresas** (Atendimento Online entre Empresas Contratadas e a SEIOP / RJ), organizada por domínio funcional para consulta rápida e futuras implementações.

---

## 1. Visão Geral da Arquitetura

O repositório é dividido em duas aplicações independentes na raiz:
- **`api/` (Laravel 13 / PHP 8.5+):** API REST JSON (`/api/v1/*`) e download seguro de anexos (`/atendimento/anexo/{id}`).
- **`web/` (React 19 + TypeScript + Tailwind CSS v4 + Vite 8):** SPA com interface padronizada ao Ecossistema GIO (`Gio`, `GioFinanças`, `GioConvênios`).

### Persistência e Integração de Dados
- **Banco Local (SQLite em `api/database/`):** armazena exclusivamente os dados do atendimento (`conversations`, `conversation_participants`, `messages`, `message_attachments`).
- **Banco Oficial GIO (PostgreSQL `db_sgo_homo` — Somente Leitura):** consultado via conexão `gio` para autenticar tokens Sanctum e ler empresas (`empresa`), obras (`projetos_seiop`), contratos (`projeto_contrato`), municípios (`municipio`), fases (`fases`) e aplicações (`aplicacao`). Nenhuma operação do GIO Empresas altera tabelas do `db_sgo_homo`.

---

## 2. Índice de Documentos

| Arquivo | Escopo |
| :--- | :--- |
| [autenticacao-e-hierarquia-acesso.md](autenticacao-e-hierarquia-acesso.md) | Token Sanctum do GIO, `X-Simular-Usuario-Id`, modo simulação local, perfis, permissões e isolamento por empresa/setor |
| [atendimento-e-encaminhamento.md](atendimento-e-encaminhamento.md) | Abertura na SUBFISCO, protocolo, setores SEIOP, encaminhamento com trilha de auditoria, conclusão e Memorando Oficial |
| [mensagens-edicao-e-moderacao.md](mensagens-edicao-e-moderacao.md) | Envio de mensagens, identidade de remetente, janela de edição/exclusão de 30s com pausa, moderação de conteúdo e anexos |
| [lixeira-e-inatividade.md](lixeira-e-inatividade.md) | Regras de elegibilidade (sem mensagens, concluído ou 7 dias inativo), Lixeira, restauração, exclusão permanente e bloqueio de `clear` |
| [integracao-gio-e-ecossistema.md](integracao-gio-e-ecossistema.md) | Conexão somente leitura ao PostgreSQL `db_sgo_homo`, sonda TCP rápida (`0.8s`), fallback API e Alternador de Ecossistema |
| [contrato-api-v1.md](contrato-api-v1.md) | Contrato completo dos endpoints REST (`/api/v1/chat/*`, `/api/v1/gio/*` e `/atendimento/anexo/{id}`) com payloads e códigos HTTP |
| [modelo-de-dados.md](modelo-de-dados.md) | Estrutura das tabelas locais (SQLite) e tabelas lidas do banco do GIO (`db_sgo_homo`) |
