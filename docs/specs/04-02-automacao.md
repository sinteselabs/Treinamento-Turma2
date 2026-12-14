# Fila, tentativas e publicação automática

**Fase:** 4 · IA e operação · **Situação:** não iniciada · **Precisa de:** 03-05, 03-06, 04-01 · **Issue:** [#15](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/15)

## O que faz

Cron/Queues/D1 orquestram coleta, geração, travas, publicação nos canais e recuperação de pendências.

## O que não faz

Não declara sucesso sem confirmação nem contrata plano pago.

## Concluída quando

- [ ] Avaliação elegível recebe no máximo uma resposta publicada.
- [ ] Falhas, quota e mensagem expirada deixam estado recuperável.
- [ ] Resultado incerto é reconciliado antes de repetir.

## Testes

- Unidade: transições e tentativas. Integração: fila, D1, IA e canais. Ponta a ponta: fluxo dos dois canais.
- **Linhas do plano de testes:** T-006, T-009, T-010, T-013

## Como será construída

- **Abordagem e interface:** Persistir tarefa antes da fila, enfileirar ID, reconciliação por Cron e proteção contra concorrência/duplicidade.
- **Risco:** Fila Free retém 24 h; CPU Free pode impedir o fluxo; medir e reportar.

## Onde no código

backend/app/domain/, backend/app/adapters/, backend/migrations/, tests/ (áreas planejadas).

## Origem

FR-09, FR-14, FR-15, UC-03, D-001, D-005.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
