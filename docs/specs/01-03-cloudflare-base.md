# Base implantada na Cloudflare

**Fase:** 1 · Base · **Situação:** não iniciada · **Precisa de:** 01-01, 01-02 · **Issue:** [#3](https://github.com/sinteselabs/Treinamento-Turma2/issues/3)

## O que faz

Prévia Pages/Worker, D1, Queues, Cron e pipeline de checagens.

## O que não faz

Não publica respostas reais nem contrata plano pago.

## Concluída quando

- [ ] Site e /health respondem na prévia.
- [ ] D1, fila e Cron passam em smoke tests.
- [ ] CI bloqueia integração sem testes, tipos, lint e build; CPU Free é medida.

## Testes

- Integração: Worker, D1, fila e Cron. Ponta a ponta: URL de prévia.
- **Linhas do plano de testes:** T-003, T-020

## Como será construída

- **Abordagem e interface:** Ambientes de prévia/piloto separados, segredos fora do Git e rollback documentado.
- **Risco:** FastAPI pode exceder 10 ms ou usar biblioteca incompatível; medir cedo.

## Onde no código

backend/app/adapters/, backend/migrations/, frontend/, tests/, configuração de deploy (áreas planejadas).

## Origem

D-003, D-005, Q-07.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
