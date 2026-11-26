# Leitura real de recomendações Facebook

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 01-03 · **Issue:** [#6](https://github.com/sinteselabs/Treinamento-Turma2/issues/6)

## O que faz

Conexão de Página Meta e leitura de recomendações novas com IDs.

## O que não faz

A escrita é investigada em 02-04.

## Concluída quando

- [ ] Recomendação posterior à conexão é lida.
- [ ] Token ou escopo insuficiente aparece como falha.

## Testes

- Unidade: normalização/deduplicação. Integração: Página real e erros simulados.
- **Linhas do plano de testes:** T-007 (Meta)

## Como será construída

- **Abordagem e interface:** Adaptador Meta separado do Google; oferece fetch_new_reviews.
- **Risco:** Permissão ou revisão do app Meta pode bloquear leitura.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, UC-02, D-001.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
