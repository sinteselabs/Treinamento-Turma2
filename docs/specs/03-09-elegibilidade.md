# Configuração da automação e elegibilidade

**Fase:** 3 · Produto web · **Situação:** não iniciada · **Precisa de:** 01-08, 03-02 · **Issue:** Issue a criar após o merge do PR de D-011

## O que faz

Gravação validada e versionada de `automation_configs` por quem tem a permissão, e a função pura `isEligible(review, config)` que decide se uma avaliação entra na resposta automática. É o contrato que a tela de 03-06 e a automação de 04-02 consomem (D-011).

## O que não faz

Não cria tela nem fixa os critérios finais com Erick (03-06); não gera nem publica (04-02).

## Concluída quando

- [ ] Sem permissão, a gravação é recusada no servidor.
- [ ] Configuração inválida é recusada com motivo; cada alteração incrementa `config_version`.
- [ ] `isEligible` cobre nota, recomendação, avaliação sem texto e automação desativada, com exemplos limítrofes.

## Testes

- Unidade: `isEligible` com casos limítrofes. Integração: gravação e permissão em PostgreSQL descartável.
- **Linhas do plano de testes:** T-012 (automação)

## Como será construída

- **Abordagem e interface:** `selection_criteria_json` com formato explícito documentado nesta spec; `isEligible` em TypeScript sem I/O, reaproveitável pela Edge Function de 04-02.
- **Risco:** critério mal definido responde avaliação indevida; os critérios concretos ainda dependem de Erick e entram como parâmetros, não como regra fixa.

## Onde no código

`supabase/functions/_shared/automation/`, `supabase/migrations/` (migração própria, se precisar), `supabase/tests/`.

## Origem

FR-11, FR-13, UC-03, D-010, D-011.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
