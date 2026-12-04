# Integração com o GIO e Ecossistema

Documentação técnica e funcional da integração somente leitura com o banco PostgreSQL do GIO (`db_sgo_homo`), fallback via API do portal e Alternador de Ecossistema (`GioIntegrationService`).

---

## 1. Para que serve / Por que existe

Conectar o GIO Empresas aos dados reais do portal GIO (**empresas contratadas, obras, contratos, municípios, fases e aplicações**) sem duplicar cadastros e **sem nunca escrever** no banco principal do SGO/GIO.

---

## 2. Mecanismos de Conexão e Resiliência

### 2.1 Sonda TCP Rápida (`isTcpReachable`)
- Antes de abrir conexão PDO com o PostgreSQL (`GIO_DB_HOST`, padrão `10.11.130.195:5432`), o serviço executa uma sonda TCP (`@fsockopen`) com timeout de **`0.8` segundos**.
- **Por que existe:** evitar travamento longo de requisições quando o ambiente local está fora da rede/VPN da SEIOP.
- Quando inacessível, o status retorna `connected: false` com a mensagem `"Servidor de banco de dados em stand-by (verifique rede SEIOP)."` e as listagens degradam graciosamente sem derrubar a aplicação.

### 2.2 Status da API do Portal (`checkApiStatus`)
- Consulta `GIO_API_URL` (padrão `https://subtsi.obras.rj.gov.br/api`) com timeout configurável via `GIO_API_TIMEOUT` (limitado entre `1s` e `3s`, padrão `3s`).
- Usado como indicador de saúde e como fallback de autenticação (`/eu/acesso`) caso o PostgreSQL não esteja acessível diretamente.

### 2.3 Cache de Resumo (`getIntegrationSummary`)
- O resumo (`database`, `api`, `stats`, `portal_url`, `environment`) é cacheado por **60 segundos** (`gio_integration_summary_v2`), podendo ser forçado via `forceRefresh = true` (usado em `GET /api/v1/gio/status`).
- **Mascaramento para Perfil Empresa (`buildScopedGioSummary`):** quando o usuário é `empresa`, as métricas globais (`total_empresas`, `total_projetos`, `total_contratos`, `total_municipios`) são mascaradas para exibir apenas a contagem das obras da própria empresa.

---

## 3. Consultas Somente Leitura ao `db_sgo_homo`

| Funcionalidade | Tabelas Consultadas (`connection('gio')`) | Regras de Restrição |
| :--- | :--- | :--- |
| **Diretório de Empresas** (`listCompanies`) | `empresa`, `projetos_seiop`, `projeto_contrato` | Bloqueado para `empresa` e `setor` (`403`). Permitido para `admin`, `auditor` e `subfisco`. Paginação de 6 a 500 itens por página. |
| **Obras da Empresa** (`getCompanyProjects`) | `projetos_seiop`, `projeto_contrato`, `municipio`, `fases` | Se usuário for `empresa`, só pode consultar o próprio `empresaId` (`403` para outros IDs). |
| **Obras & Contratos SEIOP** (`listProjects`) | `projetos_seiop`, `empresa`, `projeto_contrato`, `municipio`, `fases` | Bloqueado para `empresa` (`403`). Aplica filtro por `allowedGroupIds` / `userId` quando o perfil tem recorte de grupos no GIO. Anexa dados de conversa ativa (`active_conversation_id`, `protocol`, `current_sector`). |
| **Busca de Contratos** (`searchContracts`) | `projeto_contrato`, `projetos_seiop`, `empresa` | Bloqueado para `empresa` (`403`). Filtra por grupo/usuário do GIO. |
| **Validação de Propriedade** (`projectBelongsToCompany`) | `projetos_seiop` | Garante que uma empresa só abra atendimento vinculando `obra_id` que pertence ao seu `id_empresa`. |

---

## 4. Alternador de Ecossistema (`getEcosystemApps`)

Lê a tabela `aplicacao` do `db_sgo_homo` (quando conectada) com fallback estático para os 4 apps oficiais:
- **Gio** (`slug: gio`) — `/visao-executiva`
- **GioFinanças** (`slug: giofin`) — `/giofinancas`
- **GioConvênios** (`slug: convenios`) — `/gioconvenios`
- **GIO Empresas** (`slug: empresas`, `atual: true`) — `/`

A API filtra a lista retornada de acordo com `$ctx->authorizedAppSlugs`, respeitando os bloqueios e permissões do usuário no GIO.
