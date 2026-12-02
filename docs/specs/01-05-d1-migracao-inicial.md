# Migração inicial do D1

**Fase:** 1 · Base · **Situação:** não iniciada · **Precisa de:** nenhuma tarefa de aplicação · **Issue:** [#22](https://github.com/sinteselabs/Treinamento-Turma2/issues/22)

## O que faz

Cria `backend/migrations/0001_init.sql` com o esquema inicial D1 baseado nas entidades e regras de `docs/data-model.md`.

## O que não faz

Não cria endpoints, adaptadores, lógica de negócio ou implantação. Não transforma campos ainda indefinidos do modelo em decisões silenciosas.

## Concluída quando

- [ ] A migração aplica em D1 local vazio e cria comércios, integrantes/permissões, conexões, avaliações, respostas e configuração de automação conforme o modelo aprovado.
- [ ] Chaves, índices e restrições preservam vínculos por comércio e evitam duplicatas externas conforme contrato documentado.
- [ ] Campos e políticas ainda abertos, inclusive credenciais, retenção e exclusão, ficam explicitados sem segredos ou decisões implícitas.
- [ ] Aplicação da migração e recuperação de falha são reproduzíveis em banco descartável.

## Testes

- Aplicar em D1 local descartável; verificar esquema, restrições entre comércios e reexecução conforme a estratégia de migração escolhida.
- **Linha do plano de testes:** T-025

## Como será construída

- **Abordagem e interface:** Traduzir `docs/data-model.md` em SQL versionado, mantendo identificadores estáveis para a aplicação posterior.
- **Risco:** Decisões de retenção e formato de credenciais ainda abertas exigem revisão antes de implantação real.

## Onde no código

`backend/migrations/0001_init.sql` (arquivo exclusivo desta tarefa).

## Origem

D-003, D-004, D-005, `docs/data-model.md` e discussão da issue #3.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
