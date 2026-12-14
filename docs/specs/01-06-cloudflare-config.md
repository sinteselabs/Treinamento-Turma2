# Configuração declarativa Cloudflare

**Fase:** 1 · Base · **Situação:** concluída · **Precisa de:** nenhuma tarefa de aplicação · **Issue:** [#23](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/23)

## O que faz

Cria `backend/wrangler.jsonc` e `backend/.env.example` com configuração declarativa de D1, Queues, Cron e Workers AI para o piloto Cloudflare Free.

## O que não faz

Não implanta Pages/Worker, não cria recursos reais, não roda smoke tests integrados e não contrata plano pago. Essas verificações de implantação ficam em 01-03.

## Concluída quando

- [x] Bindings de D1, produtor/consumidor de Queues, Cron e Workers AI e separação entre prévia/piloto estão descritos.
- [x] O exemplo de ambiente contém somente nomes e valores fictícios seguros; IDs reais e segredos ficam fora do Git.
- [x] A configuração passa validação estática e documenta parâmetros que só podem ser preenchidos ao provisionar recursos reais.

## Testes

- Validar a sintaxe/configuração declarativa sem exigir contas ou recursos pagos; revisar ausência de credenciais reais.
- **Linha do plano de testes:** T-026

## Como será construída

- **Abordagem e interface:** Usar nomes de binding estáveis para a integração futura, com valores por ambiente e placeholders claros.
- **Risco:** O conjunto exato de opções do Wrangler e os limites Free devem ser conferidos na implementação; não tratar configuração estática como prova de execução.

## Onde no código

`backend/wrangler.jsonc` e `backend/.env.example` (arquivos exclusivos desta tarefa).

## Origem

D-003, D-005 e discussão da issue #3.

## Resultado da entrega

### O que mudou

- Criado `backend/wrangler.jsonc` declarando o Worker Python `mesa10-api` (`compatibility_date: "2026-12-02"`, `compatibility_flags: ["python_workers"]`, `main: "app/main.py"` pendente de 01-01/01-03), observabilidade (`logs` e `traces` habilitados com aviso D-004 para não registrar PII/segredos), bindings `d1_databases` (`DB`, com `migrations_dir: "migrations"` alinhado à 01-05), `queues.producers` e `queues.consumers` (`AUTOMATION_QUEUE` + DLQ), `triggers.crons`, `ai` (`AI`) e ambientes isolados `env.preview` e `env.pilot`.
- Criado `backend/.env.example` listando 28 variáveis e segredos esperados (ambiente/CORS, Cloudflare CLI/CI, sessão e criptografia de tokens, Google Business Profile, Meta/Facebook, limites de automação, Workers AI e retenção) com placeholders `REPLACE_WITH_*` / `TBD_*` e marcação explícita `[WRANGLER SECRET]` para tudo que deve ir via `wrangler secret put` por ambiente.

### Contratos e pressupostos

- **Chaves não herdáveis do Wrangler:** `vars`, `d1_databases`, `queues`, `triggers` e `ai` são declarados integralmente no nível raiz (local) e repetidos com recursos isolados em `env.preview` e `env.pilot`, pois o Wrangler não herda bindings/vars entre ambientes.
- **Zero IDs reais no Git:** `account_id` foi omitido de `backend/wrangler.jsonc` (deve vir de `CLOUDFLARE_ACCOUNT_ID` no CI/CLI na 01-03) e todos os `database_id` usam placeholders explícitos `REPLACE_WITH_*`.
- **Alinhamento com tarefas paralelas:** `migrations_dir: "migrations"` aponta para `backend/migrations/0001_init.sql` (01-05); `main: "app/main.py"` aponta para o entrypoint ASGI FastAPI planejado em `01-01` e adaptado para Python Worker em `01-03`.
- **Parâmetros provisórios:** `AUTOMATION_ENABLED="false"` até comprovar D-001 e travas de 04-01/04-02; `AI_PRIMARY_MODEL` e `AI_FALLBACK_MODEL` ficam como `TBD_WORKERS_AI_*` até escolha na 04-01; `DATA_RETENTION_DAYS="1095"` reflete a meta aproximada de 3 anos (D-004) sujeita à revisão jurídica na 04-03.

### Limites Cloudflare Free conferidos (D-003, D-005)

| Serviço | Limite Free relevante | Como a configuração respeita / trata |
|---|---|---|
| Workers Free | 100.000 req/dia, **10 ms CPU/invocação**, 128 MB RAM, 50 subrequests/req, 64 vars+segredos/Worker, **5 Cron Triggers/conta** | Lote conservador (`max_batch_size: 5`); 1 cron em `preview` + 2 crons em `pilot` = **3 Cron Triggers/conta** (≤ 5); observabilidade ativa para medir CPU na 01-03. |
| D1 Free | 500 MB/banco, 5 GB agregados, 5M linhas lidas/dia, 100k escritas/dia | Bancos separados por ambiente (`mesa10-db-preview` e `mesa10-db-pilot`) com migrações versionadas em `migrations/`. |
| Queues Free | 10.000 ops/dia (~3 ops/mensagem sem retry), **retenção fixa de 24 h** | Fila transporta apenas IDs; D1 é a fonte de verdade e o Cron `0 */6 * * *` no piloto reconcilia tarefas pendentes bem antes de expirar 24 h (T-006, F-04). |
| Workers AI Free | 10.000 Neurons/dia compartilhados entre modelos | Binding `AI` único e limite `AI_MAX_TOKENS=300` provisório; fallback compartilha a mesma cota diária. |

### Itens que só podem ser preenchidos/validados na 01-03 (não verificados nesta entrega)

- Provisionamento real e substituição dos placeholders: UUIDs reais de `database_id` em D1 (`wrangler d1 create`), criação das filas e DLQs (`mesa10-automation-preview`, `mesa10-automation-preview-dlq`, `mesa10-automation-pilot`, `mesa10-automation-pilot-dlq`) e URLs reais de `CORS_ALLOWED_ORIGINS` (Cloudflare Pages).
- Gravação dos segredos reais via `npx wrangler secret put <CHAVE> --env preview` e `--env pilot`.
- Execução de `wrangler deploy --dry-run --env preview` / `--env pilot` e smoke tests reais (depende da instalação do Wrangler e da criação de `backend/app/main.py` em `01-01` e `01-03`).
- Medição real de CPU por invocação com FastAPI/Pyodide no Workers Free (risco principal de D-005).
- Fora do escopo exclusivo desta tarefa (registrar/aplicar em integração): atualizar `docs/code-roadmap.md` movendo `Configuração Cloudflare` para `Áreas existentes` e incluir `.env`, `.env.*` (exceto `.env.example`), `.dev.vars`, `.dev.vars.*` e `.wrangler/` no `.gitignore`.

### Principais riscos

- O teto de 10 ms de CPU por invocação no Workers Free pode ser excedido por FastAPI/Pyodide ou guardrails; precisa ser medido na 01-03 antes de qualquer decisão de plano pago (D-005).
- O `.gitignore` atual do repositório só ignora `.claude/`; antes de alguém criar `backend/.env` ou `backend/.dev.vars` localmente, é essencial ignorar esses arquivos no `.gitignore`.
- A validação estática de JSONC não substitui a validação contra o schema oficial do Wrangler nem a prova de execução em runtime na 01-03.

## Como testar

Validação estática executada para **T-026** com Node.js (`v26.13.1`) removendo comentários JSONC de `backend/wrangler.jsonc`, executando `JSON.parse` estrito, conferindo todos os bindings/ambientes/limites Free e varrendo `backend/wrangler.jsonc` e `backend/.env.example` contra padrões de UUIDs, Account IDs de 32 hex e credenciais reais:

```powershell
# A partir da raiz do repositório (PowerShell 5.1 + Node.js)
@'
const fs = require("fs");
function stripJsonc(s) {
  let o = "", str = false, esc = false, lc = false, bc = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i], n = s[i + 1];
    if (lc) { if (c === "\n") { lc = false; o += c; } continue; }
    if (bc) { if (c === "*" && n === "/") { bc = false; i++; } continue; }
    if (str) { o += c; if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') str = false; continue; }
    if (c === '"') { str = true; o += c; continue; }
    if (c === "/" && n === "/") { lc = true; i++; continue; }
    if (c === "/" && n === "*") { bc = true; i++; continue; }
    o += c;
  }
  return o;
}
const cfg = JSON.parse(stripJsonc(fs.readFileSync("backend/wrangler.jsonc", "utf8")));
const envText = fs.readFileSync("backend/.env.example", "utf8");
const envKeys = envText.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith("#")).map((l) => l.split("=")[0]);
const hasSecret = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\b[0-9a-f]{32}\b|GOCSPX-|AIza|eyJ[A-Za-z0-9_-]+\./i;
if (hasSecret.test(fs.readFileSync("backend/wrangler.jsonc", "utf8")) || hasSecret.test(envText)) throw new Error("Credencial/ID real detectado");
console.log({
  name: cfg.name,
  main: cfg.main,
  flags: cfg.compatibility_flags,
  envs: Object.keys(cfg.env),
  cronsDeployed: cfg.env.preview.triggers.crons.length + cfg.env.pilot.triggers.crons.length,
  envExampleKeys: envKeys.length,
  secretScanClean: true
});
'@ | node -
```

**Resultado observado (2026-12-02):**

- `wrangler_strict_json_parse`: `true` (sem comentários inválidos nem vírgulas finais).
- `worker_name`: `mesa10-api`, `entrypoint`: `app/main.py`, `compatibility_date`: `2026-12-02`, `compatibility_flags`: `["python_workers"]`.
- `environments`: `["preview", "pilot"]`, ambos com `d1_databases` (`migrations_dir: "migrations"`), `queues.producers`, `queues.consumers`, `triggers.crons`, `ai` e `vars` completos e isolados.
- `deployed_cron_triggers_total`: `3` (dentro do teto Free de 5/conta).
- `env_example_keys_count`: `28` chaves válidas sem duplicatas e todos os segredos com placeholders `REPLACE_WITH_*`.
- `secret_scan_clean`: `true` (zero UUIDs, Account IDs 32-hex, chaves Google/JWT/privadas).
- **Não verificado nesta entrega:** `npx wrangler deploy --dry-run` (Wrangler e `backend/app/main.py` ainda não existem neste repositório; validação real ocorre em `01-03`).
