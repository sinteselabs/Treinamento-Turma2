# Decisão sobre canais sintéticos

**Data:** 2026-12-11
**Branch:** `codex/synthetic-channel-decisions`

## Contexto e decisão

Erick autorizou demonstrar o fluxo Google e Meta com avaliações sintéticas nesta entrega, pois não há negócio piloto elegível. D-008 substitui a exigência de publicação real de D-001 para o aceite atual. D-009 exige um adaptador Meta substituível, sem afirmar que apenas uma chave resolve permissões ou rotas da Graph API.

## Trabalho realizado

- Registradas D-008 e D-009 em `docs/decisions.md`.
- A numeração foi ajustada após rebase porque `main` já continha D-007 sobre o smoke de fila.
- Criadas as issues #41 (simulador Google) e #42 (simulador e contrato Meta), com Pedro e Sofia, milestone da fase 2.
- Atualizadas as issues #4 a #7 para critérios sintéticos e revisados plano, specs, teste, arquitetura, requisitos e repasses.
- Identificada a PR #40, de Sofia, com a fundação de avaliações sintéticas. As issues novas devem reaproveitá-la após revisão.

## Validação e riscos

- `git diff --check` passou sem erros de whitespace. O comando `blueprint` não está instalado localmente; a checagem Blueprint não foi executada. Testes da aplicação não foram executados, pois esta entrega altera planejamento e documentação, não código.
- Publicação real em Google e Meta não foi comprovada. A rota oficial para responder a recomendações Meta e o suposto custo da API precisam ser confirmados antes de ativar um adaptador real.
- PR documental [#43](https://github.com/sinteselabs/Treinamento-Turma2/pull/43) aberta em rascunho. O rebase resolveu os conflitos com `main`.
- A PR #43 mostra três jobs que não iniciaram: o GitHub informa falha recente de pagamento ou limite de gastos da conta. O pipeline permanece sem validação. Nenhum plano pago foi contratado.
- A PR #40 tem checagens opcionais com falha e ainda depende de revisão; seu código não integra esta alteração documental.
