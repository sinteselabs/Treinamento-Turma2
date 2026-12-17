# Confirmação de resposta Google no modo simulado

**Fase:** 2 · Prova dos canais · **Situação:** integrada no modo simulado (D-008) · **Precisa de:** 02-01 · **Issue:** [#5](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/5)

## O que faz

Resposta enviada ao simulador Google e confirmada na avaliação sintética correta, conforme D-008.

## O que não faz

IA e automação entram na fase 4.

## Concluída quando

- [x] Resposta aparece na avaliação sintética correta e é marcada como simulada.
- [x] Resultado incerto não vira sucesso nem novo envio cego.

## Testes

- Unidade: estados e erros. Contrato: publicação e consulta simuladas; timeout e resultado incerto.
- **Linhas do plano de testes:** T-001/T-009 (Google)

## Como será construída

- **Abordagem e interface:** Texto controlado, ID externo e consulta de confirmação; oferece publish_reply/get_reply.
- **Risco:** Risco de avaliação errada ou resposta duplicada; verificar IDs e estado.

## Onde no código

`supabase/functions/google-reviews/replies.ts` e `replies_test.ts` (D-010). O simulador Python legado em `backend/app/adapters/google_synthetic.py` fica até a troca da prévia.

## Origem

FR-08, FR-09, UC-03, D-008.

## Resultado da entrega

- **O que mudou:** `publish_reply` e `get_reply` em `supabase/functions/google-reviews/replies.ts`, sobre o simulador da 02-01. A resposta guarda `mode: simulated`, `origin: synthetic` e `externally_published: false` (D-008). Sem rota HTTP (D-007): quem chama são os testes e, depois, o consumidor da 04-02.
- **Espelha a API oficial** (consultada em 2026-12-16): `PUT .../accounts/*/locations/*/reviews/*/reply` cria ou atualiza a resposta, então há **uma resposta por avaliação** e nenhuma chave de idempotência; a avaliação devolve `reviewReply`; escopo `business.manage`; `comment` até 4096 bytes. Fontes: [updateReply](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/updateReply) e [Review](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews).
- **Regras:** a avaliação precisa estar entre as que a conexão lê (mesmo comércio e conta, publicada depois de `connected_at`); senão, `ReplyNotFoundError`. Repetir com o mesmo texto devolve a resposta existente. Outro texto numa avaliação já respondida dá `ReplyConflictError`, porque trocar o texto é edição (UC-04, 03-05), não publicação.
- **Resultado incerto:** `timeout_after_write` grava e devolve timeout; `get_reply` acha a resposta e repetir não duplica. `timeout_before_write` não grava; `get_reply` dá não encontrada e a nova tentativa publica. Token vencido, cota, erro do servidor, conta errada e outro comércio não gravam nada.
- **Pressupostos e limites:** o estado da publicação no produto (`responses`) é da 03-05/04-02; aqui só o lado "Google". A API real só aceita resposta em local verificado e tem moderação (`reviewReplyState`: PENDING, REJECTED, APPROVED); o simulador confirma na hora. Edição e exclusão (`deleteReply` existe) ficam para a 03-05.
- **Revisão:** a escolha de recusar outro texto em vez de sobrescrever, como a API real faria.

## Como testar

Em `supabase/functions/`: `npx --yes deno@2.9.9 test google-reviews/` → 22 testes passaram (6 novos: T-001, T-009 ×3, avaliação inelegível, falhas sem gravação). `deno check google-reviews/replies.ts` sem erros. Não verificado: canal Google real (D-008).
