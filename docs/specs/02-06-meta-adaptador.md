# 02-06 · Simulador Meta e contrato para adaptador real

**Fase:** 2 · Prova dos canais · **Situação:** não iniciada · **Precisa de:** 01-03 · **Issue:** [#42](https://github.com/sinteselabs/Treinamento-Turma2/issues/42)

## O que faz

Define a porta de canal Meta, cria recomendações sintéticas e um simulador de leitura/resposta que 02-03 e 02-04 exercitam; documenta configuração necessária ao futuro adaptador real, conforme D-009.

## O que não faz

Não afirma que basta inserir uma chave para obter acesso ou que existe operação oficial de resposta a recomendações; não contrata serviço pago.

## Concluída quando

- [ ] `fetch_new_reviews`, `publish_reply` e `get_reply` possuem contrato e testes compartilháveis com futura implementação real.
- [ ] Casos sintéticos incluem ID, texto, recomendação positiva/negativa, autor fictício, paginação, duplicatas e falhas de token, permissão, timeout e confirmação.
- [ ] Configuração seleciona simulador sem alterar o domínio; modo simulado é visível e segredos não entram no Git.
- [ ] Limitações oficiais de leitura e escrita na versão atual da Graph API ficam registradas como não verificadas quando falta prova.

## Testes

- Unidade e contrato: normalização, deduplicação, estados de publicação e erros.
- **Linhas do plano de testes:** T-001, T-007, T-009 (modo sintético).

## Como será construída

- **Abordagem e interface:** adaptador isolado com contrato explícito, configuração de provedor por ambiente e estados distintos para simulação, conexão e publicação externa.
- **Risco:** permissões, revisão do app e disponibilidade da rota oficial podem impedir a integração real; a estimativa de custo Meta permanece aberta.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, FR-09, UC-02, UC-03, D-008, D-009.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
