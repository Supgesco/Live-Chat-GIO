# GIO Empresas — Ecossistema GIO (SEIOP / RJ)

Aplicação avulsa do **Ecossistema GIO** para atendimento online entre **todas as empresas cadastradas no GIO** e a **SEIOP (Secretaria de Estado de Infraestrutura e Obras Públicas / Governo do Estado do Rio de Janeiro)**.

---

## 🏛️ Fluxo Institucional de Atendimento

1. **Porta de Entrada Única (Empresa ⇄ SUBFISCO):**
   - Todas as empresas contratadas cadastradas no banco de dados do GIO (`db_sgo_homo.empresa`) podem abrir atendimento online diretamente com a **SUBFISCO (Subsecretaria de Fiscalização)** vinculando sua obra, contrato e processo SEI reais.
2. **Encaminhamento Setorial com Trilha de Auditoria SEIOP:**
   - Após a triagem inicial, a SUBFISCO encaminha formalmente o atendimento para os setores competentes:
     - **Setor de Finanças (SUBFIN / GioFin):** Saldo de empenho, liquidação de medições e SIAFE.
     - **Projetos e Prazos (SUBPROJ):** Cronogramas, projetos executivos e termos aditivos de prazo.
     - **Assessoria Jurídica e Convênios (ASJUR):** Minutas contratuais, reajustes, TAC e pareceres.
     - **Protocolo e Cadastro:** Credenciamento, certidões e processos SEI.
   - Todo encaminhamento e conclusão é registrado na trilha de auditoria e no **Memorando Oficial SEIOP** para impressão.

---

## 🎨 Padrão Visual e Integração com o Ecossistema GIO

- **Front-end (React 19 + TypeScript + Tailwind CSS v4 + Vite 8):**
  - Reproduz integralmente a identidade do **GIO** e **GioConvênios**: sidebar retrátil com destaque laranja (`bg-orange-500/80`), marca `GIO EMP`, `BotaoTema` com **View Transitions API**, fundos blueprint claro/escuro (`white_blueprint_sheets_bg.jpg` / `blueprint_bg.jpg`), topbar azul institucional (`#005a92` → `#003d6b`) com textura do mapa do RJ (`mapa_rio_header.jpg`) e **Alternador de Ecossistema** com redirecionamento real para **Gio**, **GioFinanças** e **GioConvênios**.
- **Back-end (PHP 8.5+ / Laravel 13):**
  - API REST JSON completa (`/api/v1/chat/*` e `/api/v1/gio/*`) integrada **somente leitura** ao banco PostgreSQL do GIO (`db_sgo_homo`: `empresa`, `projetos_seiop`, `projeto_contrato`, `municipio`, `fases`, `aplicacao`).
  - Banco local SQLite dedicado para persistência de conversas, mensagens e anexos (sem alterar o banco do GIO).

---

## 📁 Estrutura do Projeto

- `api/` — Back-end **Laravel 13 (PHP 8.5+)** servindo a API REST (`/api/v1/*`) e o download seguro de anexos (`/atendimento/anexo/{id}`).
- `web/` — Front-end **React 19 + TypeScript + Tailwind CSS v4 + Vite 8** (com assets estáticos em `web/public/`).

---

## 🛠️ Como Executar

### 1. Back-end (`api/`)

```bash
cd api
composer install

cp .env.example .env
php artisan key:generate
php artisan storage:link
php artisan migrate
php artisan db:seed

# Para desenvolvimento local sem token Sanctum do portal GIO:
# defina GIO_ACCESS_SIMULATION=true no api/.env

php artisan serve
```

### 2. Front-end (`web/`)

Em outro terminal:

```bash
cd web
npm install
cp .env.example .env
npm run dev
```

Acesse: `http://localhost:5174` (o Vite faz proxy automático de `/api` e `/atendimento` para `http://127.0.0.1:8005`).

Para gerar o build de produção do front-end (`web/dist/`):

```bash
cd web
npm run build
```
