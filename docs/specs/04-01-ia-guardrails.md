# IA, mascaramento e guardrails

**Fase:** 4 · IA e operação · **Situação:** não iniciada · **Precisa de:** 03-04 · **Issue:** [#14](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/14)

## O que faz

Workers AI gera resposta em pt-BR; dados pessoais são tratados antes, formato/regras/conteúdo são validados, com fallback limitado.

## O que não faz

Não chama API externa de publicação; isso é 04-02.

## Concluída quando

- [ ] Nome/ID do autor nunca vão ao modelo.
- [ ] Exemplos normais passam no tom; saídas inadequadas, vazias ou maliciosas são bloqueadas.
- [ ] Modelo alternativo é tentado dentro do limite e da cota.

## Testes

- Unidade: mascaramento/regras. Integração: Workers AI e payload. Avaliação: cinco exemplos AI-01.
- **Linhas do plano de testes:** T-004, T-008, T-023

## Como será construída

- **Abordagem e interface:** Separar geração de validação; não registrar texto bruto em log; modelos exatos escolhidos por qualidade e cota.
- **Risco:** Mascaramento imperfeito e cota compartilhada podem impedir resposta; marcar pendente.

## Onde no código

backend/app/domain/, backend/app/adapters/, tests/ (áreas planejadas).

## Origem

FR-06, FR-14, FR-15, AI-01, D-004, D-005.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
