# 02-05 · Dados sintéticos e simulador Google

**Fase:** 2 · Prova dos canais · **Situação:** integrada (issue #41 fechada) · **Precisa de:** 01-03 · **Issue:** [#41](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/41)

## O que faz

Cria avaliações sintéticas variadas e um simulador Google atrás dos contratos de leitura e resposta usados por 02-01 e 02-02, conforme D-008.

## O que não faz

Não acessa Google Business Profile nem comprova publicação externa. O HTTP, os segredos e os adaptadores reais não foram alterados.

## Concluída quando

- [x] Casos sintéticos cobrem notas, textos, datas, autores fictícios, avaliações sem texto, paginação, duplicatas e falhas.
- [x] IDs externos sintéticos são estáveis; autorização vencida, timeout e resultado incerto não viram sucesso falso.
- [ ] Modo simulado é identificado na API e na interface; troca futura para API real fica documentada.
- [x] Nenhuma chamada ou publicação real é feita ou afirmada.

## Testes

- Unidade/contrato: fixtures, leitura, paginação terminal, falhas de autorização, timeout e publicação, reconciliação, erros 403/429/5xx e isolamento por comércio.
- **Linhas do plano de testes:** T-001, T-007, T-009 (modo sintético).

## Como será construída

- **Abordagem e interface:** porta de canal isolada da implementação, com simulador determinístico e configuração por ambiente.
- **Risco:** dados sintéticos não cobrem todos os comportamentos reais; registrar explicitamente cenários não verificados.

## Onde no código

- `backend/app/adapters/google_synthetic.py`
- `backend/app/domain/review_contract.py`
- `tests/test_google_synthetic.py`

## Origem

FR-05, FR-09, UC-02, UC-03, D-008.

## Resultado da entrega

O adaptador Google sintético usa dados determinísticos sem PII, IDs distintos dos fixtures compartilhados e mantém origem sintética/simulação explícitas. A paginação conserva o cursor temporal inclusive ao terminar e rejeita cursores de página sem `page_size` ou inválidos. Os cenários de timeout diferenciam gravação ocorrida e não ocorrida; reconciliação consulta somente o estado mantido pelo simulador e não recebe confirmação arbitrária. Leitura e publicação validam falhas conhecidas, entradas, avaliação e comércio. Não houve chamada de rede nem publicação externa.

Em 2026-12-16, foram acrescentadas 23 avaliações fornecidas para a demonstração aos catálogos Python legado e Deno ativo (`google-sim-007` a `google-sim-029`). As notas e o estilo informal, inclusive os casos exagerados, foram preservados. Marca e nomes de atendentes foram substituídos por nomes fictícios; autores, IDs e datas também são fictícios. As datas de julho de 2026 foram atribuídas apenas para manter paginação e corte temporal determinísticos. O catálogo Google passa a ter 29 IDs únicos, além da duplicata deliberada de `google-sim-006`. O simulador Meta não foi alterado, pois as avaliações recebidas têm estrelas e não recomendações positivas/negativas.

## Como testar

Na worktree desta entrega, `cd backend && python3 -m pytest ../tests/test_google_synthetic.py ../tests/test_synthetic_reviews.py -q` passou: **52 testes**. `git diff --check` passou. A suíte backend completa e os gates de frontend não foram executados nesta validação; o ambiente atual não tem `uv` nem `fastapi`. CI anterior não substitui esta validação local e deverá ser reexecutado após atualizar a PR.

Na ampliação de 2026-12-16, `cd backend && uv run --locked pytest -q` passou com **95 testes**; `cd supabase/functions && npx --yes deno@2.9.9 test --node-modules-dir=auto google-reviews/` passou com **23 testes**; `npx --yes deno@2.9.9 check --node-modules-dir=auto google-reviews/index.ts google-reviews/replies.ts` passou. Um comparador local confirmou os mesmos 23 pares de nota/texto nos catálogos Python e Deno. Os demais gates serão registrados no PR. A prova externa de leitura/publicação real segue pendente.

## Como trocar para a API real

Manter os contratos `fetch_new_reviews`, `publish_reply`, `get_reply` e `reconcile_reply`, adaptar erros de HTTP às famílias `InvalidTokenError`, `InsufficientScopeError`, `ReviewFetchTimeoutError` e `ReplyPublish*Error`, e persistir reconciliação/idempotência antes de repetir qualquer escrita incerta. Toda operação deve validar conexão e comércio. A migração para API real exige autorização e validação independente; nenhum resultado sintético comprova publicação externa.
