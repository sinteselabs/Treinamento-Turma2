# Configuração da automação e elegibilidade

**Fase:** 3 · Produto web · **Situação:** integrada (issue #83 fechada) · **Precisa de:** 01-08, 03-02 · **Issue:** [#83](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/83)

## O que faz

Gravação validada e versionada de `automation_configs` por quem tem a permissão, e a função pura `isEligible(review, config)` que decide se uma avaliação entra na resposta automática. É o contrato que a tela de 03-06 e a automação de 04-02 consomem (D-011).

## O que não faz

Não cria tela nem fixa os critérios finais com Erick (03-06); não gera nem publica (04-02).

## Concluída quando

- [ ] Sem permissão, a gravação é recusada no servidor. (implementado; teste SQL aguarda o CI)
- [ ] Configuração inválida é recusada com motivo; cada alteração incrementa `config_version`. (implementado; teste SQL aguarda o CI)
- [x] `isEligible` cobre nota, recomendação, avaliação sem texto e automação desativada, com exemplos limítrofes.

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

## Formato de `selection_criteria_json`

Os três campos são obrigatórios e nenhum outro é aceito:

```json
{
  "ratings": [4, 5],
  "recommendation_types": ["positive"],
  "include_without_text": false
}
```

| Campo | Tipo | Significado |
|---|---|---|
| `ratings` | lista de inteiros de 1 a 5 | Notas aceitas. Lista vazia: nenhuma avaliação com nota entra. |
| `recommendation_types` | lista com `"positive"` e/ou `"negative"` | Recomendações aceitas (Facebook). Lista vazia: nenhuma recomendação entra. |
| `include_without_text` | booleano | `true` aceita avaliação sem texto (nulo ou só espaços). |

Regra de `isEligible` (falha fechada): só é elegível com `enabled = true`, critérios válidos, ao menos um sinal (nota ou recomendação) e **todos** os sinais presentes aceitos; depois, texto não vazio ou `include_without_text = true`. O valor padrão da coluna (`{}`) é inválido, então nada é elegível antes da primeira gravação. Os valores concretos ficam com Erick (03-06); o formato só define os parâmetros.

## Resultado da entrega

- **Gravação:** migração `supabase/migrations/20261216230900_automation_config.sql` cria `public.save_automation_config(p_commerce_id, p_expected_version, p_enabled, p_selection_criteria, p_default_tone)`, `security definer`, executável só por `authenticated`. Recusa sem login (`28000`), sem a permissão `configure_automation`, de outro comércio ou integrante desativado (`42501`, mesmo erro para comércio inexistente), configuração inválida com motivo na mensagem (`22023`: `Invalid enabled`, `Invalid selection criteria`, `Unknown selection criterion`, `Invalid ratings`, `Invalid recommendation types`, `Invalid include_without_text`, `Invalid tone`) e versão desatualizada (`40001`, evita sobrescrever a edição de outra pessoa). Cada alteração efetiva incrementa `config_version` e grava `updated_by_member_id`; gravar o mesmo conteúdo devolve a versão atual sem incrementar. A tabela continua sem escrita direta pelo navegador.
- **Elegibilidade:** `supabase/functions/_shared/automation/eligibility.ts` exporta `isEligible(review, config)` e `parseCriteria(value)`, sem I/O, com os nomes das colunas de `reviews` e `automation_configs` para 04-02 passar as linhas direto.
- **Pressupostos meus:** formato acima (listas em vez de faixa de nota, para casar com caixas de seleção da tela 03-06); avaliação com nota e recomendação precisa ter as duas aceitas; `default_tone` é aparado (vazio vira nulo) e validado com `^[A-Za-zÀ-ÖØ-öø-ÿ -]{1,30}$`, subconjunto da regra de `generateReply` em `_shared/ai/reply.ts`, para que uma configuração aceita nunca bloqueie a geração.
- **Riscos e revisão:** a validação existe em SQL e em TypeScript; mudar o formato exige mudar os dois e os dois testes. `isEligible` não reconhece critério novo: qualquer campo a mais torna a configuração inválida e desliga a automação até ajustar o código.

## Como testar

- `deno check supabase/functions`: todos os arquivos checados sem erro, incluindo `_shared/automation/`.
- `deno test supabase/functions`: 58 testes passaram, 0 falharam; os 7 de `_shared/automation/eligibility_test.ts` cobrem nota nos limites, recomendação, nota e recomendação juntas, avaliação sem sinal, sem texto (nulo, vazio, só espaços), automação desativada, listas vazias e critérios malformados.
- **Não verificado:** `supabase/tests/automation_config.sql` (permissão, versão, motivos de recusa e isolamento entre comércios, T-012) foi escrito mas não executado; PostgreSQL não está instalado nesta máquina. Roda no job PostgreSQL do CI ou em `powershell -File supabase/tests/run-local.ps1` depois de incluir o arquivo na lista.
