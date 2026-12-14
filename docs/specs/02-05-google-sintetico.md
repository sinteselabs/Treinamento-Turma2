# 02-05 · Dados sintéticos e simulador Google

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 01-03 · **Issue:** [#41](https://github.com/sinteselabs/Treinamento-Turma2/issues/41)

## O que faz

Cria avaliações sintéticas variadas e um simulador Google atrás dos contratos de leitura e resposta usados por 02-01 e 02-02, conforme D-008.

## O que não faz

Não acessa Google Business Profile nem comprova publicação externa.

## Concluída quando

- [ ] Casos sintéticos cobrem notas, textos, datas, autores fictícios, avaliações sem texto, paginação, duplicatas e falhas.
- [ ] IDs externos sintéticos são estáveis; autorização vencida, timeout e resultado incerto não viram sucesso falso.
- [ ] Modo simulado é identificado na API e na interface; troca futura para API real fica documentada.

## Testes

- Unidade e contrato: fixtures e operações `fetch_new_reviews`, `publish_reply`, `get_reply`; falhas e deduplicação.
- **Linhas do plano de testes:** T-001, T-007, T-009 (modo sintético).

## Como será construída

- **Abordagem e interface:** porta de canal isolada da implementação, com simulador determinístico e configuração por ambiente.
- **Risco:** dados sintéticos não cobrem todos os comportamentos reais; registrar explicitamente os cenários não verificados.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, FR-09, UC-02, UC-03, D-008.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
