# Playbook: IA e Cloudflare — Calderón e Lucas

> **Em resumo:** Calderón e Lucas cuidam da geração e validação de respostas, das tarefas assíncronas, dos dados na Cloudflare e dos deploys. Consomem os contratos da aplicação web definidos com Pedro e Sofia.

**Transição D-010:** os passos Cloudflare abaixo são da prévia histórica. O alvo usa PostgreSQL, Supabase Queues/Cron e Edge Functions; Pages permanece. Preparação e prova do novo ambiente estão no [roteiro Supabase](supabase-preview.md). Não remover a prévia anterior antes da validação e do plano de retorno.

## Responsabilidades

- Configurar Pages e a base Supabase, incluindo PostgreSQL, Queues, Cron, Edge Functions, ambientes, CI e deploys; manter a prévia Python/D1/Cloudflare até a substituição comprovada.
- Implementar mascaramento de dados, geração com Workers AI, guardrails, tentativas e fallback de modelo.
- Persistir tarefas, reconciliar resultados incertos e impedir publicação duplicada.
- Medir cotas, CPU, latência e falhas; evidenciar limites que impedirem a operação automática.

## Tarefas desta frente

| Tarefa | Spec |
|---|---|
| 01-03 · Base Cloudflare e pipeline | `docs/specs/01-03-cloudflare-base.md` |
| 01-07 · Segredos locais e callbacks OAuth | `docs/specs/01-07-segredos-oauth.md` |
| 02-04 · Apoio ao contrato Meta | `docs/specs/02-04-facebook-publicacao.md` |
| 04-01 · IA e guardrails | `docs/specs/04-01-ia-guardrails.md` |
| 04-02 · Automação e reconciliação | `docs/specs/04-02-automacao.md` |
| 04-03 · Apoio aos dados e exclusão | `docs/specs/04-03-retencao-exclusao.md` |
| 05-01 e 05-02 · Validação e entrega | `docs/specs/05-01-validacao.md`, `docs/specs/05-02-entrega.md` |

## Antes de começar

1. Ler `.blueprint/state.md`, a spec e as dependências em `docs/plan.md`.
2. Consultar as linhas de adaptadores, migrações, domínio, testes e configuração de deploy em `docs/code-roadmap.md`.
3. Ler D-004/D-005 em `docs/decisions.md`, `docs/data-classification.md` e os contratos da aplicação web em `docs/architecture.md`.

## Segredos e observabilidade antes de OAuth real (01-07 · T-027)

- Criar `backend/.env` ou `backend/.dev.vars` somente após conferir o `.gitignore`. Os exemplos (`backend/.env.example`) não contêm credenciais. Antes de cada PR, conferir arquivos rastreados com `git ls-files` e revisar o diff; não colocar códigos OAuth, tokens nem URL de callback com parâmetros em issue, PR ou diário.
- A configuração raiz de `backend/wrangler.jsonc`, herdada por `preview` e `pilot`, mantém `observability.enabled`, logs persistidos, logs de invocação e traces desligados. `redact_query_string: true` prepara uma futura habilitação, mas não substitui o teste na Cloudflare. Não habilitar destinos externos de logs/traces nem registrar a URL completa no código.
- Validar com o Wrangler da entrega, em `backend/`: `npx --yes wrangler@4.171.1 deploy --dry-run --env preview --outdir .wrangler/issue-28-preview` e repetir com `--env pilot --outdir .wrangler/issue-28-pilot`. O `dry-run` valida a configuração, mas não confirma o comportamento do serviço implantado. Conferir também `git check-ignore -v --no-index backend/.env backend/.dev.vars backend/.wrangler/teste` na raiz do repositório.
- Para reativar observabilidade, primeiro implantar somente em ambiente isolado sem credenciais reais, enviar uma callback fictícia com `?code=TESTE&state=TESTE` e inspecionar logs e traces persistidos, além de qualquer destino configurado. Confirmar que nenhum parâmetro aparece. Só então decidir quais capturas podem voltar a ser habilitadas; repetir a prova após troca de versão do Wrangler ou mudança de configuração. Registrar o resultado na spec e na 01-03 antes de usar OAuth real.

Referências: [configuração e herança de ambientes no Wrangler](https://developers.cloudflare.com/workers/wrangler/configuration/) e [campos de observabilidade da API Workers](https://developers.cloudflare.com/api/resources/workers/).

## Ao concluir

1. Registrar resultado, comandos e riscos na spec; atualizar os documentos e o mapa afetados.
2. Obter revisão de outra pessoa e testes automáticos verdes antes de integrar ou publicar.
3. Registrar a sessão em `.blueprint/journal/sessions/`.
4. Repassar a Pedro e Sofia estados de automação, contratos de resposta da API, limites operacionais e falhas visíveis no site.

## Decisões fora desta frente

Contratar plano pago, trocar banco/provedor ou alterar tratamento de dados exige nova decisão. Regras de produto e permissões são definidas em conjunto com Pedro e Sofia antes de alterar a integração.
