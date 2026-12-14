# Publicação real no Google

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 02-01 · **Issue:** [#5](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/5)

## O que faz

Resposta de teste enviada ao Google e confirmada na avaliação correta.

## O que não faz

IA e automação entram na fase 4.

## Concluída quando

- [ ] Resposta aparece no Google.
- [ ] Resultado incerto não vira sucesso nem novo envio cego.

## Testes

- Unidade: estados e erros. Integração: publicação real e consulta; timeout simulado.
- **Linhas do plano de testes:** T-001/T-009 (Google)

## Como será construída

- **Abordagem e interface:** Texto controlado, ID externo e consulta de confirmação; oferece publish_reply/get_reply.
- **Risco:** Risco de avaliação errada ou resposta duplicada; verificar IDs e estado.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-08, FR-09, UC-03, D-001.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
