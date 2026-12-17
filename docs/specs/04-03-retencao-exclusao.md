# Retenção e exclusão local

**Fase:** 4 · IA e operação · **Situação:** não iniciada · **Precisa de:** 04-05, 03-08 · **Issue:** [#16](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/16)

## O que faz

Encerramento de conta remove dados locais conforme política aprovada, sobre a expiração agendada de 04-05 (D-011).

## O que não faz

Não remove por padrão resposta já publicada no Google/Facebook.

## Concluída quando

- [ ] Prazo exato e exceções são validados com Erick e revisão jurídica antes de dados reais.
- [ ] Conta encerrada perde acesso e dados locais seguem política de exclusão.
- [ ] Backups/logs têm tratamento documentado.

## Testes

- Unidade: cálculo de expiração. Integração: D1 e tarefas de exclusão. Ponta a ponta: encerramento.
- **Linhas do plano de testes:** T-005, T-022

## Como será construída

- **Abordagem e interface:** Rotina agendada e trilha mínima, com segregação de dados e documentação de exceções.
- **Risco:** Exclusão incompleta em backup/log ou remoção externa indevida; teste de restauração.

## Onde no código

backend/app/domain/, backend/app/adapters/, backend/migrations/, frontend/, tests/ (áreas planejadas).

## Origem

D-004, D-011, Q-09, FR-02.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
