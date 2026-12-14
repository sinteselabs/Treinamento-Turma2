# Convites e permissões independentes

**Fase:** 3 · Produto web · **Situação:** não iniciada · **Precisa de:** 03-01 · **Issue:** [#9](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/9)

## O que faz

Dono cadastra equipe e concede/revoga seis permissões aplicadas pelo servidor.

## O que não faz

Telas de equipe entram em 03-03.

## Concluída quando

- [ ] Só dono altera permissões do próprio comércio.
- [ ] Chamada direta sem permissão falha.
- [ ] Nova conta começa sem concessões até decisão diversa.

## Testes

- Unidade: matriz de ações. Integração: D1 e rotas. Ponta a ponta: concessão/revogação.
- **Linhas do plano de testes:** T-002, T-012

## Como será construída

- **Abordagem e interface:** Centralizar require_permission e auditar mudança de acesso.
- **Risco:** Nova rota pode ignorar permissão; revisar matriz em CI.

## Onde no código

backend/app/api/, backend/app/domain/, backend/migrations/, tests/ (áreas planejadas).

## Origem

FR-03, FR-04, FR-12, UC-01.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
