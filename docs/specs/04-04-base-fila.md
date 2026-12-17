# Base da fila, tentativas e reconciliação

**Fase:** 4 · IA e operação · **Situação:** integrada (PRs #90, #91, #92, #97 e #104); issue #84 aguardando conferência para fechar · **Precisa de:** 01-08, 01-09, 04-01 · **Issue:** [#84](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/84)

## O que faz

Primeira parte de 04-02 (D-011): fila `pgmq`, os dois jobs do Supabase Cron (agendamento e consumidor), reserva condicional, contagem de tentativas, estado terminal `rejected`, pausa retomável e reconciliação de `ready`, `publishing` vencido e `uncertain_result`, tudo testado com IA e canal falsos.

## O que não faz

Não aplica a elegibilidade real (03-09) nem publica pelos adaptadores de canal; essa ligação fica em 04-02.

## Concluída quando

- [ ] Mensagem entregue duas vezes ou consumidores concorrentes não geram duas publicações no canal falso.
- [ ] Mensagem enfileirada é consumida pelo job do Cron, sem chamada manual.
- [ ] Os casos de timeout, 5xx e queda do consumidor seguem as transições da spec de 04-02.

## Testes

- Unidade: transições, limite de tentativas e reenfileiramento com fila, IA e canal falsos. Integração: `pgmq` e Cron em PostgreSQL descartável.
- **Linhas do plano de testes:** T-009, T-010, T-030

## Como será construída

- **Abordagem e interface:** segue a seção "Como será construída" de `04-02-automacao.md`, que continua sendo a referência das regras. A migração acrescenta as colunas de tentativa e `rejected` ao `CHECK` de `responses`. Com a integração de D-014, o merge aplica essa migração na prévia: o job PostgreSQL precisa estar verde antes.
- **Risco:** disponibilidade de `pgmq` e Cron no plano Free a confirmar na prévia.

## Onde no código

`supabase/migrations/` (migração própria), `supabase/functions/` (agendamento e consumo), `supabase/tests/`.

## Origem

FR-09, FR-14, FR-15, F-03, F-04, F-07, D-010, D-011, D-014.

## Resultado da entrega

Entregue em três PRs para ficar abaixo de ~400 linhas: (1) estados, reserva, tentativas e fila (`*_automation_queue.sql`, `supabase/tests/automation_queue.sql`); (2) reconciliação e jobs do Cron (`*_automation_reconcile.sql`, `supabase/tests/automation_reconcile.sql`), em cima do (1); (3) Edge Functions `automation-consumer` e `automation-scheduler`, independente dos dois.

**Mudanças**

- Migração `20261217030200_automation_queue.sql`: `rejected` no `CHECK` de `responses.status`; colunas `attempt_count`, `next_attempt_at` (quando a reconciliação pode agir; `null` = terminal ou pausada) e `lease_token` (reserva do consumidor). Funções `automation_reserve`, `automation_advance`, `automation_reconcile`, `automation_resume`, `automation_read` e `automation_delete`, executáveis só por `service_role`. Onde há `pgmq`, `pg_cron` e `pg_net` (prévia), cria a fila `automation` e os jobs `automation-scheduler` (a cada 5 min) e `automation-consumer` (a cada minuto); em PostgreSQL puro (CI) só o esquema é aplicado.
- Edge Functions `automation-scheduler` (chama a reconciliação; 04-02 acrescenta coleta e elegibilidade) e `automation-consumer` (lê até 3 mensagens com 300 s de invisibilidade, reserva, gera com `generateReply` de 04-01, publica e grava o resultado; a mensagem só sai da fila depois do estado gravado).
- Regras: reserva condicional por `UPDATE … WHERE` com token, então só um consumidor avança; consumidor antigo cuja reserva venceu não grava nada. Cada entrada em `generating` ou `publishing` conta uma tentativa, limite 6. Falha comprovadamente anterior ao envio → `temporary_failure` com espera exponencial (1, 2, 4… até 60 min); sem prova (timeout depois do envio, 5xx, exceção) → `uncertain_result`; recusa confirmada → `rejected`, terminal. Esgotado o limite, a resposta fica em `temporary_failure` com `next_attempt_at = null` e o motivo em `last_error_code` (pausa); `automation_resume` zera a contagem e a devolve à fila. `publishing` com reserva vencida vira `uncertain_result` e só é reenviada depois de consulta ao canal com ausência confirmada; consulta inconclusiva mantém o bloqueio. Segunda resposta para avaliação com resposta em curso ou publicada fica pausada com `review_already_answered`.
- Chamada pelo Cron com segredo próprio (`automation_cron_secret` no Vault e `AUTOMATION_CRON_SECRET` nas funções); a chave de serviço não sai das funções.

**Pressupostos e limites**

- Canal: até 04-02 ligar as funções de 03-08, o consumidor publicado usa um canal que nunca envia (`not_sent: channel_unavailable`) e consulta sempre inconclusiva; nada é declarado publicado. Sem os segredos da IA, a geração grava `temporary_failure: ai_unconfigured`.
- Só respostas com `origin = 'ai'` entram na automação. Linhas que já existiam antes da migração ficam com `next_attempt_at = null` e não são pegas sozinhas.
- Para os jobs funcionarem na prévia faltam passos fora do Git: criar no Vault `automation_project_url` e `automation_cron_secret`, definir `AUTOMATION_CRON_SECRET` nos segredos das funções e `verify_jwt = false` para as duas funções em `supabase/config.toml` (o segredo é conferido dentro da função). Sem isso os jobs não fazem nada e as funções respondem 401.
- `pgmq`, `pg_cron` e `pg_net` funcionaram no plano Free da prévia (2026-12-17); o risco da spec está resolvido.

**Pontos de revisão**

- Limite de 6 tentativas e intervalos (reserva de 5 min, reenfileiramento após 10 min, Cron de 1 e 5 min) estão fixos no SQL; ajustar com as medidas de T-030.
- O resultado da IA e a geração contam tentativas separadas da publicação; uma geração bem-sucedida na última tentativa pausa sem publicar.

## Como testar

- `deno check supabase/functions` e `deno test supabase/functions` (executados em 2026-12-17: 57 testes passaram, incluindo os 6 de `automation-consumer/consume_test.ts` com fila, IA e canal falsos: reentrega e consumidores concorrentes publicam uma vez; timeout e 5xx viram `uncertain_result`; consulta antes de reenviar; falha da IA não publica; mensagem só sai da fila após o estado gravado; só o segredo do Cron é aceito).
- `supabase/tests/automation_queue.sql` (reserva exclusiva, token vencido, reconciliação, índice único, `rejected` terminal, pausa e retomada): verificado no job PostgreSQL do CI (verde na `main` após a integração dos PRs); antes disso só tinha rodado no PGlite.
- **Prévia (`mesa10-preview`, 2026-12-17), verificado:** migrações `030200` e `030500` aplicadas; funções `automation-scheduler` e `automation-consumer` publicadas; jobs do Cron `automation-scheduler` (`*/5`) e `automation-consumer` (a cada minuto) ativos; fila `pgmq` `automation` criada; segredos no Vault e nas funções cadastrados. Uma resposta sintética `origin = 'ai'`, `status = 'pending'` saiu de `pending` sozinha, sem chamada manual, e terminou em `temporary_failure` com `last_error_code = channel_unavailable`, `attempt_count = 2`, `ai_model = @cf/mistralai/mistral-small-3.1-24b-instruct` e texto gerado. Comprova Cron, fila, consumidor e IA; nada foi publicado em canal (D-008/D-009). Os dados de teste foram removidos ao final.
- **Ainda não verificado:** recuperação de falhas reais na prévia (consumidor interrompido, reentrega) e o canal real, que entram com 04-02.
