# Ampliação do catálogo sintético Google (02-05)

O usuário forneceu 23 avaliações com notas de 1 a 5 para acrescentar à demonstração. Elas foram incluídas no simulador Python legado e na Edge Function Google ativa, mantendo IDs `google-sim-007` a `google-sim-029`, origem sintética, autores fictícios e datas determinísticas em julho de 2026.

As avaliações foram derivadas do texto fornecido. A marca e os nomes dos atendentes citados foram substituídos por referências fictícias; as notas e o tom informal, inclusive exageros, foram preservados. As datas não vieram do texto original e não representam publicação real. A Meta não recebeu esses casos porque seu contrato usa recomendações positivas/negativas, não estrelas.

Validação local: `uv run --locked pytest -q` em `backend/` passou com 95 testes; `npx --yes deno@2.9.9 test --node-modules-dir=auto google-reviews/` em `supabase/functions/` passou com 23 testes; `deno check` dos dois módulos Google passou. A paridade dos 23 pares de nota/texto entre Python e Deno também foi conferida. Testes externos Google e publicação real não foram executados. Revisão por outra pessoa e CI do PR permanecem como gates de integração.
