# Confirmação de resposta Meta no modo simulado

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 02-03 · **Issue:** [#7](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/7)

## O que faz

Simulador Meta responde à recomendação sintética correta e confirma o resultado sem declarar publicação externa.

## O que não faz

Operação real na Meta depende de rota oficial, permissões e conta autorizada; não é critério de D-008.

## Concluída quando

- [ ] Contrato, permissões e condições oficiais conhecidas ficam registrados, com lacunas explícitas.
- [ ] Resposta simulada aparece na recomendação sintética correta; nenhuma publicação externa é alegada.

## Testes

- Unidade: estados/erros. Contrato: chamada e confirmação simuladas. Ponta a ponta: resposta identificada como sintética.
- **Linhas do plano de testes:** T-001/T-009 (Facebook)

## Como será construída

- **Abordagem e interface:** Pesquisar a escrita oficial e exercer `publish_reply`/`get_reply` no simulador antes das telas.
- **Risco:** API pode não oferecer escrita a recomendações; registrar integração real como não verificada.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-09, UC-03, D-008, D-009.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
