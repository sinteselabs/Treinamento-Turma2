# Expiração agendada dos dados locais

**Fase:** 4 · IA e operação · **Situação:** integrada (issue #85 fechada) · **Precisa de:** 01-08 · **Issue:** [#85](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/85)

## O que faz

Primeira parte de 04-03 (D-011): cálculo de `retention_expires_at` por categoria e job do Supabase Cron que remove ou anonimiza o que expirou, com trilha mínima.

## O que não faz

Não trata encerramento de conta nem remove respostas publicadas no Google ou Facebook (04-03). O prazo exato ainda depende de Erick e revisão jurídica: fica como parâmetro.

## Concluída quando

- [ ] Prazo calculado por categoria e testado na virada de data.
- [ ] O job remove apenas o que expirou e registra quantas linhas tratou, sem dados pessoais no registro.

## Testes

- Unidade: cálculo de expiração. Integração: job em PostgreSQL descartável com dados vencidos e não vencidos.
- **Linhas do plano de testes:** T-005 (base), T-022

## Como será construída

- **Abordagem e interface:** colunas `retention_expires_at` já existentes em `reviews` e `responses`; prazo em parâmetro, não fixo no código (D-004).
- **Risco:** exclusão indevida por prazo errado; testar com relógio controlado.

## Onde no código

`supabase/migrations/` (migração própria), `supabase/tests/`.

## Origem

D-004, D-011, Q-09, FR-02.

## Resultado da entrega

- **Mudanças:** migração `supabase/migrations/20261217030100_retention_expiry.sql`:
  - `private.retention_policies` guarda o prazo por categoria (`review`, `response`), inicialmente `3 years` (D-004); trocar o prazo é um `update`, sem nova versão do código; um gatilho recalcula a expiração das linhas já gravadas daquela categoria.
  - `private.retention_expires_at(categoria, início)` calcula em UTC, independente do fuso da sessão. Gatilhos em `reviews` (a partir de `received_at`) e `responses` (a partir de `created_at`) preenchem `retention_expires_at` quando vem nulo; linhas existentes recebem o valor na migração.
  - `private.expire_retained_data(p_now)` apaga respostas vencidas, apaga avaliações vencidas sem resposta e anonimiza (autor e texto nulos, `external_review_id` trocado por `expired:<uuid aleatório>` para não localizar a avaliação no canal nem colidir com um ID recebido) as vencidas que ainda têm resposta, que são apagadas quando a última resposta vencer. Cada execução grava só contagens em `private.retention_runs`, sem IDs, texto ou dados de autor.
  - Onde `pg_cron` existe (Supabase), o job `retention-expiry` roda todo dia às 06:17 UTC (03:17 em Brasília). No PostgreSQL puro do CI o agendamento é pulado.
- **Pressupostos:** prazo único de três anos para as duas categorias até Erick e a revisão jurídica fecharem a política; respostas publicadas no Google ou Facebook continuam lá (04-03).
- **Limites:** não trata encerramento de conta, backups nem `member_access_events` (04-03). Uma resposta em `publishing` com prazo vencido também seria apagada; com prazo de anos isso não deve acontecer.
- **Pontos de revisão:** ativação de `pg_cron` na prévia `mesa10-preview` pelo merge (D-014); horário do job.

## Como testar

- `supabase/tests/retention_expiry.sql` cobre: virada de ano, 29 de fevereiro e sessão fora de UTC; prazo lido do parâmetro; cálculo no insert; job um microssegundo antes do vencimento (nada sai), no vencimento (só o vencido sai, a avaliação com resposta viva é anonimizada, inclusive o ID do canal), recálculo das linhas gravadas ao mudar o prazo, nova execução sem recontagem, remoção da avaliação anonimizada quando a resposta vence, e contagens gravadas. Também confere que `authenticated` não executa o job nem lê o registro.
- **Não verificado:** o teste SQL não foi executado (sem PostgreSQL nesta máquina); roda no job PostgreSQL do CI depois de acrescentado a `run-local.ps1` e `.github/workflows/ci.yml`. O agendamento real no Supabase também não foi verificado: após o merge, conferir `select jobname, schedule from cron.job` na prévia.
- `deno check supabase/functions` e `deno test supabase/functions` (51 passaram) seguem verdes; a tarefa não muda funções.

### Correção após o PR #89

- **Mudança:** `20261217030400_retention_anonymized_marker.sql` acrescenta `reviews.retention_anonymized_at`. A rotina passa a usar esse marcador para evitar nova anonimização. O formato de `external_review_id` deixa de ser usado como prova de que o ID foi substituído.
- **Migração de linhas anteriores:** avaliações já anonimizadas pelo job antigo não têm marcador. Se ainda possuírem uma resposta, receberão um novo ID aleatório e o marcador na próxima execução. Isso pode acrescentar uma contagem de anonimização por linha antiga nessa execução, sem restaurar dados pessoais.
- **Teste observado:** `powershell -NoProfile -File supabase/tests/run-local.ps1` passou em PostgreSQL 18 descartável, incluindo uma avaliação vencida cujo ID real já tinha o formato `expired:<UUID>` e não tinha autor nem texto. A primeira execução trocou o ID e gravou o marcador; a segunda preservou ambos.
- **Limite:** o Cron hospedado na prévia continua sem comprovação nesta correção.
