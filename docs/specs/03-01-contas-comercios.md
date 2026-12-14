# Contas e isolamento entre comércios

**Fase:** 3 · Produto web · **Situação:** não iniciada · **Precisa de:** 01-03 · **Issue:** [#8](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/8)

## O que faz

Cadastro de comércio, login/logout e sessão que limita dados ao comércio autenticado.

## O que não faz

Convites e seis permissões entram em 03-02.

## Concluída quando

- [ ] Dois comércios não acessam dados um do outro por ID.
- [ ] Login/logout e expiração funcionam.

## Testes

- Unidade: ator e comércio. Integração: sessões e D1. Ponta a ponta: duas contas.
- **Linhas do plano de testes:** T-019

## Como será construída

- **Abordagem e interface:** commerce_id vem da sessão, nunca do navegador; cria identidade compartilhada.
- **Risco:** Rota esquecida pode expor outro comércio; teste cruzado em toda rota.

## Onde no código

backend/app/api/, backend/app/domain/, backend/app/adapters/, backend/migrations/, tests/ (áreas planejadas).

## Origem

FR-01, FR-02, NFR-06.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
