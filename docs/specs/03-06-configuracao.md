# Configuração da automação

**Fase:** 3 · Produto web · **Situação:** não iniciada · **Precisa de:** 03-00, 03-02, 03-04 · **Issue:** [#13](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/13)

## O que faz

Dono ou delegado escolhe critérios das avaliações, tom e ativação automática no onboarding e nas configurações.

## O que não faz

Não executa geração nem publicação; isso é 04-02.

## Concluída quando

- [ ] Critérios são salvos por comércio e podem ser alterados por autorizado.
- [ ] Sem permissão, chamada direta é rejeitada.

## Testes

- Unidade: elegibilidade. Integração: D1 e autorização. Ponta a ponta: configuração por dono/delegado.
- **Linhas do plano de testes:** T-012 (automação)

## Como será construída

- **Abordagem e interface:** Parâmetros explícitos e versionados; critérios concretos confirmados com Erick antes da conclusão.
- **Risco:** Critério mal definido pode responder avaliação indevida; testar exemplos limítrofes.

## Onde no código

backend/app/domain/, backend/app/api/, frontend/, backend/migrations/, tests/ (áreas planejadas).

## Origem

FR-11, FR-13, UC-03.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
