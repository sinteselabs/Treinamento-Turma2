# Leitura real de recomendações Facebook

**Fase:** 2 · Prova dos canais · **Situação:** implementada localmente; evidência real pendente · **Precisa de:** 01-03 · **Issue:** [#6](https://github.com/sinteselabs/Treinamento-Turma2/issues/6)

## O que faz

Conexão de Página Meta e leitura de recomendações novas com IDs.

## O que não faz

A escrita é investigada em 02-04.

## Concluída quando

- [ ] Recomendação posterior à conexão é lida.
- [x] Token ou escopo insuficiente aparece como falha clara em simulação.

## Testes

- Unidade: normalização/deduplicação. Integração: Página real e erros simulados.
- **Linhas do plano de testes:** T-007 (Meta)

## Como será construída

- **Abordagem e interface:** Adaptador Meta separado do Google; oferece fetch_new_reviews.
- **Risco:** Permissão ou revisão do app Meta pode bloquear leitura.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, UC-02, D-001.

## Resultado da entrega

Implementado o adaptador `backend/app/adapters/meta.py`, separado do entrypoint HTTP.
O adaptador normaliza recomendação, autor, tipo positivo/negativo, data e ID
externo; rejeita registros sem ID externo; filtra pelo marco posterior à conexão
e remove duplicatas por ID dentro da coleta e contra IDs já conhecidos.

Falhas OAuth com token inválido, expirado ou permissão insuficiente são
classificadas separadamente de outros erros temporários da API. Credenciais não
são registradas no código ou nos testes.

Presumido: o endpoint de recomendações da página é consultado pelo Graph API em
`/{page-id}/ratings`, com `created_time` disponível para aplicar o marco da
conexão. Esta suposição ainda precisa ser confirmada pela conta Página real.

Não verificado: API Meta real, aprovação/permissões do app, tipo exato dos
campos de uma recomendação de produção e publicação do canal ficam fora desta
tarefa e dependem de credenciais reais e da tarefa 02-04.

## Como testar

Comandos solicitados:

`cd backend && uv run --locked pytest`

`cd frontend && npm ci && npm run test && npm run typecheck && npm run lint && npm run build`

`git diff --check origin/main...HEAD`

Resultado observado:

- A ferramenta bloqueou a execução de `uv`, Python e `npm` antes dos testes,
  informando que era necessário usuário interativo; nenhum resultado de suite
  pôde ser produzido neste ambiente.
- `git diff --check origin/main...HEAD` passou sem erros.
- Os testes unitários e a integração simulada de T-007 foram adicionados em
  `tests/test_meta_adapters.py`, mas não foram executados nesta entrega.
- Evidência real da API Meta não foi realizada porque não foram fornecidas
  credenciais autorizadas nem uma Página de teste.
