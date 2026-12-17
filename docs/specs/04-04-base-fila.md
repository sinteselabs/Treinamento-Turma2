# Base da fila, tentativas e reconciliação

**Fase:** 4 · IA e operação · **Situação:** não iniciada · **Precisa de:** 01-08, 01-09, 04-01 · **Issue:** Issue a criar após o merge do PR de D-011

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

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
