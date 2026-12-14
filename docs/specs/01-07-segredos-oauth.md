# 01-07 · Proteger segredos locais e callbacks OAuth antes da implantação

**Fase:** 1 · Base · **Situação:** implementada em branch; revisão pendente · **Precisa de:** 01-06 · **Issue:** [#28](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/28)

## O que faz

Impede que arquivos locais com credenciais entrem no Git e que parâmetros de callbacks OAuth do Google e da Meta sejam persistidos em logs ou traces do Worker. Complementa a configuração declarativa da 01-06 (PR #27) antes do uso de credenciais e OAuth reais.

## O que não faz

Não implanta recursos Cloudflare, não cria credenciais, não muda o fluxo OAuth da aplicação nem substitui os testes integrados da 01-03, 02-01 e 02-03. A aprovação do PR #27 não depende desta tarefa.

## Concluída quando

- [x] O .gitignore exclui backend/.env, backend/.env.*, backend/.dev.vars, backend/.dev.vars.* e backend/.wrangler/, preservando backend/.env.example; nenhum arquivo com segredo real está rastreado.
- [x] A configuração de observabilidade aceita pelo Wrangler usado no projeto impede a persistência de code, state e outros parâmetros das callbacks OAuth em logs e traces. A captura ficou desativada até teste remoto da redação de query strings.
- [x] A alternativa de captura desativada foi comprovada por configuração aceita pelo Wrangler; comandos e resultados ficam registrados abaixo. Nenhuma callback foi enviada a um Worker implantado nesta entrega.

## Ordem e dependências

A proteção do Git deve estar aplicada **antes de criar arquivos locais com segredos reais**. A proteção dos logs deve estar comprovada **antes do primeiro deploy com callbacks OAuth reais**. Uma prévia isolada sem credenciais reais pode avançar na 01-03 enquanto esta tarefa é implementada. A 01-07 não bloqueia o merge declarativo da 01-06.

## Como será construída

- Atualizar .gitignore com regras ancoradas para os arquivos locais do backend e uma exceção explícita para .env.example. Verificar git ls-files para identificar arquivos sensíveis já rastreados; se existirem, remover apenas do índice, preservar cópias locais e tratar eventual exposição.
- Revisar backend/wrangler.jsonc e a versão real do Wrangler para escolher proteção suportada de query strings em observabilidade. Não presumir que um JSONC sintaticamente válido seja aceito pelo Wrangler.
- Atualizar docs/playbooks/ia-cloudflare.md ou o guia pertinente com a forma de configurar e conferir a proteção antes da integração.

## Onde no código

`.gitignore`, `backend/wrangler.jsonc` e `docs/playbooks/ia-cloudflare.md`. A implementação pertence ao PR da issue #28.

## Testes

**Linha do plano de testes:** T-027 (a executar na implementação).

1. Rodar git check-ignore -v --no-index para backend/.env, backend/.env.preview, backend/.dev.vars, backend/.dev.vars.preview e backend/.wrangler/teste; confirmar que todos são ignorados. Confirmar que git check-ignore --no-index backend/.env.example não encontra regra ativa e que git ls-files não lista segredos reais.
2. Validar a configuração com o schema/CLI do Wrangler efetivamente instalado, nos ambientes relevantes; registrar versão e comando.
3. Em ambiente de teste, enviar callback fictícia com ?code=TESTE&state=TESTE e conferir que os parâmetros não aparecem nos logs/traces persistidos; caso a captura esteja desativada, comprovar essa condição. Nunca usar código OAuth real no teste.

## Origem

Issue #28, revisão do PR #27, D-003, D-004, D-005 e T-026. A 01-03 continua responsável por integração e smoke tests reais.

## Resultado da entrega

**2026-12-07 — planejamento:** esta spec, o vínculo no plano e T-027 foram propostos em PR documental. Nenhuma regra de Git ou configuração de Worker foi alterada nesta entrega. A validação de runtime e o teste de callback permanecem não verificados até a implementação da issue #28.

**2026-12-08 — implementação:** `.gitignore` passou a ignorar os arquivos locais de credenciais e o cache do Wrangler, com exceção explícita para `.env.example`. `backend/wrangler.jsonc` desliga observabilidade, logs persistidos, logs de invocação e traces nos ambientes raiz, `preview` e `pilot` (configuração herdada). `redact_query_string: true` fica preparado para uma futura habilitação, sujeita a teste remoto com parâmetros fictícios. O playbook documenta a verificação antes de OAuth real.

**Comandos e resultados observados:**

- `git check-ignore -v --no-index backend/.env backend/.env.preview backend/.dev.vars backend/.dev.vars.preview backend/.wrangler/teste`: os cinco caminhos foram ignorados pelas regras esperadas. `git check-ignore --no-index backend/.env.example` retornou 1 (não ignorado). `git ls-files backend/.env backend/.env.* backend/.dev.vars backend/.dev.vars.* backend/.wrangler/**` listou apenas `backend/.env.example`; nenhum segredo real rastreado foi encontrado.
- Em `backend/`, `npx --yes wrangler@4.171.1 deploy --dry-run --env preview --outdir .wrangler/issue-28-preview` e o mesmo comando com `pilot` passaram (código 0); `deploy --dry-run --outdir .wrangler/issue-28-local` passou para a configuração raiz, com o aviso esperado de ambiente não especificado. Nenhum deploy remoto foi feito. O `dry-run` aceitou `redact_query_string`, `persist` e os campos que desativam logs e traces.
- Para T-027, a alternativa segura é a captura desligada. A configuração aceita pelo Wrangler mostra `observability.enabled: false`, `logs.enabled: false`, `logs.invocation_logs: false`, `logs.persist: false`, `traces.enabled: false` e `traces.persist: false`. O caso `?code=TESTE&state=TESTE` não foi enviado a um Worker remoto porque a 01-03 ainda não provisionou a prévia. Antes de reativar a captura ou implantar OAuth real, repetir esse caso fictício num Worker isolado e inspecionar logs/traces persistidos.
- `npx --yes blueprintlabs check` passou: todas as verificações aplicáveis retornaram `ok`; uma verificação de decisão substituída foi ignorada por não haver tal decisão. Esta checagem é informativa pela 01-04.

**Riscos e limites:** o `dry-run` confirma aceitação da configuração, não o comportamento remoto da Cloudflare. Logs/traces do Worker ficam indisponíveis para medir T-003/T-020; usar métricas sem URL até a prova remota. Um log escrito explicitamente pela aplicação com URL ou token ainda exigirá revisão nas tarefas de OAuth. A revisão por outra pessoa e o pipeline do PR continuam pendentes.
