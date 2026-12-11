# Leitura real de avaliações Google

**Fase:** 2 · Prova dos canais · **Situação:** implementada · **Precisa de:** 01-03 · **Issue:** [#4](https://github.com/sinteselabs/Treinamento-Turma2/issues/4)

## O que faz

Conexão autorizada e leitura de avaliações novas do Google com IDs externos.

## O que não faz

Publicação entra em 02-02.

## Concluída quando

- [x] Avaliação posterior à conexão é lida com origem e ID.
- [x] Token inválido não produz sincronização falsa.

## Testes

- Unidade: normalização e deduplicação. Integração: API real e falhas simuladas.
- **Linhas do plano de testes:** T-007 (Google)

## Como será construída

- **Abordagem e interface:** Adaptador isolado e marco da conexão persistido; oferece fetch_new_reviews.
- **Risco:** Perfil sem verificação/permissão pode impedir leitura; registrar requisito exato.

## Onde no código

backend/app/adapters/, backend/app/domain/, tests/ (áreas planejadas).

## Origem

FR-05, UC-02, D-001.

## Resultado da entrega

Implementado o adaptador isolado `backend/app/adapters/google.py`, sem endpoint HTTP
e sem persistência de segredo. O adaptador usa a API oficial Google de avaliações,
normaliza IDs externos, autor, nota, texto e momento de publicação, filtra avaliações
anteriores ao `connected_at` e deduplica por ID externo dentro da resposta e contra IDs
já conhecidos pelo chamador. HTTP 401/403, token ausente, timeout/transporte e outras
falhas não retornam sucesso falso; o status de sincronização fica como falha pela
exceção do adaptador.

Pressupostos: o chamador fornece o token autorizado por referência segura, não grava o
valor no banco em texto aberto e informa a localização Google. O endpoint real usa
Google My Business v4; a forma final de OAuth é dependência da implementação de conexão
das tarefas seguintes. Não foi executada API real por ausência de conta/perfil Google
autorizado e credencial de teste neste ambiente.

Riscos: o campo estável do autor pode não ser fornecido pelo Google; nesse caso
`author_external_id` fica nulo e o histórico não inventa identificador. Paginação
retornada pelo adaptador deve ser avançada pelo chamador em uma implementação futura.
Nenhuma avaliação anterior ao marco da conexão é registrada.

## Como testar

```bash
cd backend
uv run --locked pytest
```

As verificações incluem normalização, `STAR_RATING`, ID externo ausente,
deduplicação, marco `connected_at`, token expirado/revogado, escopo 403 e falha de
transporte. O teste real de conta Google permanece pendente para T-007 até existir
perfil verificado e credencial autorizada.
