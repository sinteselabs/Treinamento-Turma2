# Prévia Pages/Worker e CI da aplicação

**Fase:** 1 · Base · **Situação:** não iniciada · **Precisa de:** 01-01, 01-02, 01-04, 01-05, 01-06 · **Issue:** [#3](https://github.com/sinteselabs/Treinamento-Turma2/issues/3)

## O que faz

Implanta a prévia isolada de Pages e Python Worker, integra D1, Queues e Cron à aplicação e configura testes, tipos, lint e build como checagens obrigatórias de PR. Mede CPU no Workers Free e documenta rollback.

## O que não faz

O CI documental Blueprint informativo pertence à 01-04, a migração inicial D1 à 01-05 e a configuração declarativa Cloudflare à 01-06. Não publica respostas reais nem contrata plano pago.

## Concluída quando

- [ ] Site e `health` respondem na prévia separada do piloto.
- [ ] Worker, D1, fila e Cron passam em smoke tests integrados.
- [ ] Testes, tipos, lint e build da aplicação bloqueiam integração quando falham; a checagem Blueprint da 01-04 continua informativa.
- [ ] CPU por invocação, cotas gratuitas relevantes e procedimento de rollback ficam registrados.

## Testes

- Integração: Worker, D1, fila e Cron. Ponta a ponta: URL de prévia.
- **Linhas do plano de testes:** T-003, T-020

## Como será construída

- **Abordagem e interface:** Usar os artefatos de 01-04, 01-05 e 01-06, com ambientes de prévia/piloto separados e segredos fora do Git. Configurar pipeline da aplicação depois que 01-01 e 01-02 fornecerem comandos reais.
- **Risco:** FastAPI pode exceder 10 ms de CPU Free ou usar biblioteca incompatível; medir cedo.

## Onde no código

`backend/app/adapters/`, `frontend/`, `tests/` e configuração de deploy (áreas planejadas); os arquivos exclusivos das tarefas 01-04 a 01-06 não são alterados nesta entrega.

## Origem

D-003, D-005, Q-07 e discussão da issue #3.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
