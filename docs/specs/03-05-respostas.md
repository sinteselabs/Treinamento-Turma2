# Respostas manuais, edição e exclusão

**Fase:** 3 · Produto web · **Situação:** não iniciada · **Precisa de:** 03-00, 03-04, 03-08 · **Issue:** [#12](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/12)

## O que faz

Na tela de avaliações, usuário autorizado escreve/publica e dono ou delegado edita/apaga, sobre as funções de 03-08 (D-011); a tela mostra o estado confirmado.

## O que não faz

Automação por IA entra em 04-02; operação externa não disponível não será simulada como sucesso.

## Concluída quando

- [ ] Cada ação exige sua permissão independente.
- [ ] Estado local corresponde ao canal confirmado.
- [ ] Edição concorrente devolve conflito.

## Testes

- Unidade: permissões/versões. Integração: Google/Meta e D1. Ponta a ponta: criar/editar/apagar.
- **Linhas do plano de testes:** T-011

## Como será construída

- **Abordagem e interface:** Controle de versão, estados e adaptadores oficiais; efeito externo marcado somente após confirmação.
- **Risco:** Edição/exclusão Meta pode não existir; informar capacidade real.

## Onde no código

`frontend/src/`.

## Origem

FR-07, FR-08, FR-10, UC-04, D-011.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
