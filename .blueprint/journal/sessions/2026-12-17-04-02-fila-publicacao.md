# 2026-12-17 · 04-02 Ligar a fila à elegibilidade e à publicação (parte 1, rascunho)

- **Pedido:** ligar o consumidor de 04-04 à elegibilidade de 03-09 e à publicação simulada de 03-08, sem tocar em canal real (D-008/D-009).
- **Feito:** migração `automation_publish` (candidatas, criação de `pending`, contexto do canal), `collect.ts` no scheduler, canal simulado no consumidor, testes Deno e SQL.
- **Em aberto (Calderón):** ingestão de avaliações no banco, conta fixa dos simuladores, ausência no simulador volátil, mapeamento de recusa, cancelar pendentes ao desligar a automação. Detalhe na spec 04-02.
- **Verificação:** `deno check` e 80 testes passam; SQL não verificado (sem PostgreSQL local).
