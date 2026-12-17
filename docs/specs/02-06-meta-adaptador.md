# 02-06 · Simulador Meta e contrato para adaptador real

**Fase:** 2 · Prova dos canais · **Situação:** integrada (issue #42 fechada) · **Precisa de:** 01-03 · **Issue:** [#42](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/42)

## O que faz

Define a porta de canal Meta, cria recomendações sintéticas e um simulador de leitura/resposta que 02-03 e 02-04 exercitam; documenta configuração necessária ao futuro adaptador real, conforme D-009.

## O que não faz

Não acessa a Graph API, não afirma que basta inserir uma chave para obter acesso ou que existe operação oficial de resposta a recomendações e não contrata serviço pago. Credenciais configuradas para o provedor `real` não são usadas por esta implementação.

## Concluída quando

- [x] `fetch_new_reviews`, `publish_reply` e `get_reply` possuem contrato v1 e testes reutilizáveis por futura implementação real.
- [x] Casos sintéticos incluem recomendação positiva/negativa, texto/autor ausente, paginação, duplicatas, falhas tipadas, timeout e reconciliação sem afirmação externa.
- [x] Configuração seleciona o simulador sem alterar o domínio; tokens não aparecem no `repr` nem em logs.
- [x] Limitações documentais verificadas na Graph API v27.0; a rota de resposta a recomendações segue não comprovada.
- [ ] A interface separa visualmente os estados “simulado”, “conectado” e “publicado externamente”. Esta entrega não alterou a interface.

## Testes

- Contrato v1: catálogo, normalização, cursor composto, deduplicação compartilhada, escopo de autorização, isolamento comércio/Página, idempotência/conflito, timeout reconciliável, 429/5xx e ausência de publicação externa em todo resultado sintético.
- **Linhas do plano de testes:** T-001, T-007, T-009 (modo sintético).

## Como será construída

- **Abordagem e interface:** `MetaReviewAdapterV1` é a porta estrutural com `CONTRACT_VERSION = "1.0"`; configuração do provedor é por ambiente.
- **Risco:** permissões, revisão do app e disponibilidade da rota oficial podem impedir integração real; custo Meta permanece sem autorização.

## Onde no código

- `backend/app/adapters/meta_synthetic.py`
- `backend/app/domain/review_contract.py`
- `tests/test_meta_synthetic.py`

## Origem

FR-05, FR-09, UC-02, UC-03, D-008, D-009.

## Pesquisa e limites da Graph API

Consulta direta à documentação oficial vigente em 2026-12-16 (Graph API v27.0): [`GET /{page-id}/ratings`](https://developers.facebook.com/docs/graph-api/reference/page/ratings/) lista recomendações e exige token de Página com tarefa `CREATE_CONTENT`, `MANAGE` ou `MODERATE` e permissão `pages_read_user_content`; a referência informa que criação/atualização no edge Ratings não são operações disponíveis. A referência [`Recommendation`](https://developers.facebook.com/docs/graph-api/reference/recommendation/) diz que não pode ser consultada diretamente e que o edge/field que a retorna foi descontinuado em v22.0+, com erro 12. A referência geral [`Comment`](https://developers.facebook.com/docs/graph-api/reference/comment/) documenta criação de comentários em `/{video_id}/comments`, não um endpoint para responder a Recommendation. Portanto, as fontes consultadas não comprovam uma rota de resposta a recomendações; isso não prova impossibilidade por outra rota ou versão/permissão. `open_graph_story` e webhook permanecem sem validação nesta tarefa. Antes de implementar integração, confirmar a documentação oficial vigente, permissões e comportamento com uma Página de teste autorizada. O app precisa de aprovação, Página vinculada, permissões oficiais e rota comprovada.

## Resultado da entrega

O adaptador sintético Meta implementa o contrato v1 e expõe uma porta estrutural para uma implementação futura. A deduplicação compartilhada preserva versão mais recente e acusa conflito de autor; a paginação ordena por instante UTC/ID, usa cursor opaco composto e mantém o cursor terminal. Leituras/escritas verificam escopo apropriado e comércio/Página; idempotência é escopada e recusa reutilização incompatível. Timeout mantém `reconciliation_needed` e a repetição da escrita é bloqueada até reconciliação. Todo resultado do simulador mantém `origin="synthetic"` e `externally_published=False`. Nenhuma chamada externa ou publicação real ocorreu. A issue permanece em revisão.

## Como testar

Na worktree desta entrega, `cd backend && python3 -m pytest ../tests/test_meta_synthetic.py ../tests/test_synthetic_reviews.py -q` passou: **61 testes**. `git diff --check` passou. A suíte backend completa não foi coletada porque `fastapi` está ausente no ambiente (`ModuleNotFoundError`); `uv` também não está instalado. Os gates completos e a validação de Graph API atual permanecem pendentes.
