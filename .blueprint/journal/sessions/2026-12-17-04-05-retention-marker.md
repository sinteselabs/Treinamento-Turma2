# 04-05 · Marcador de anonimização após o PR #89

O PR #89 inferia que uma avaliação já estava anonimizada quando seu `external_review_id` tinha o formato `expired:<UUID>`. Um canal pode fornecer originalmente um ID nesse formato; se autor e texto também vierem vazios, a avaliação vencida manteria o ID real.

Foi criada uma migração incremental que acrescenta `reviews.retention_anonymized_at` e atualiza `private.expire_retained_data` para consultar o marcador. O teste de retenção agora reproduz o ID fornecido pelo canal e verifica a primeira execução e a repetição do job.

`powershell -NoProfile -File supabase/tests/run-local.ps1` passou em PostgreSQL 18 descartável, com todas as migrações e testes SQL da branch. O Cron hospedado ainda não foi testado. Avaliações anonimizadas antes desta migração serão reprocessadas uma vez, sem reexpor o ID original.
