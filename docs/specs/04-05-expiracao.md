# Expiração agendada dos dados locais

**Fase:** 4 · IA e operação · **Situação:** não iniciada · **Precisa de:** 01-08 · **Issue:** Issue a criar após o merge do PR de D-011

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

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
