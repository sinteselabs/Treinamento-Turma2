# Contas e isolamento entre comércios

**Fase:** 3 · Produto web · **Situação:** implementada localmente; revisão e CI do PR pendentes · **Precisa de:** 01-03 · **Issue:** [#8](https://github.com/sinteselabs/Treinamento-Turma2/issues/8)

## O que faz

Cadastro de comércio, login/logout e sessão que limita dados ao comércio autenticado.

## O que não faz

Convites e seis permissões entram em 03-02.

## Concluída quando

- [x] Dois comércios não acessam dados um do outro por ID.
- [x] Login/logout e expiração funcionam.

## Testes

- Unidade: ator e comércio. Integração: sessões e D1. Ponta a ponta: duas contas.
- **Linhas do plano de testes:** T-019

## Como será construída

- **Abordagem e interface:** commerce_id vem da sessão, nunca do navegador; cria identidade compartilhada.
- **Risco:** Rota esquecida pode expor outro comércio; teste cruzado em toda rota.

## Onde no código

`backend/app/api/identity.py`, `backend/app/domain/identity.py`, `backend/app/adapters/d1_identity.py`, `backend/migrations/0002_sessions.sql`, `tests/test_identity_sessions.py`.

## Origem

FR-01, FR-02, NFR-06.

## Resultado da entrega

**Método de login:** e-mail e senha, decidido em D-008.

**O que mudou**
- `0002_sessions.sql` cria `sessions`, que guarda só o SHA-256 do token, com `expires_at` e `revoked_at`. Também cria um índice único global de e-mail em `members`. A 0001 não foi alterada.
- `domain/identity.py` tem as regras puras: hash PBKDF2-HMAC-SHA256 com 600 mil iterações e sal de 16 bytes (as iterações ficam gravadas no hash), senha de 10 a 128 caracteres, e-mail normalizado em minúsculas, token `secrets.token_urlsafe(32)` e sessão de 12 h com expiração absoluta.
- `adapters/d1_identity.py` faz o acesso ao D1. Toda leitura de integrante filtra por `commerce_id` da sessão; o cadastro cria comércio e dono num `batch` atômico.
- `api/identity.py` expõe `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/session` e `GET /members/{member_id}`, além do guarda `require_actor`. O cookie `mesa10_session` é `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/` e dura 12 h.
- Login com e-mail inexistente e login com senha errada dão a mesma resposta e gastam o mesmo tempo de hash. Integrante ou comércio inativo perde a sessão. ID de outro comércio responde 404, igual a ID inexistente.

**Pressupostos (revisar)**
- Um e-mail pertence a um único integrante em todo o Mesa10, para o login por e-mail não ser ambíguo. Se uma pessoa precisar atuar em dois comércios (03-02), será preciso escolher o comércio após o login.
- Sessão de 12 h sem renovação.
- O dono não ganha linha em `member_permissions`; as permissões são da 03-02.
- Só a violação de `UNIQUE` em `members.email` vira 409; qualquer outra falha do banco sobe como 500.
- O cadastro responde 409 para e-mail já usado, o que revela que o e-mail tem conta. Isso é aceito no cadastro, mas não no login.

**Limites e riscos**
- **CPU:** o hash com 600 mil iterações levou cerca de 184–205 ms em CPython nativo nesta máquina, muito acima dos 10 ms de CPU por invocação do Workers Free (D-005), e no Pyodide tende a ser mais lento. O limite de CPU real não foi verificado, porque a equipe não fará deploy agora. Antes do piloto, medir na prévia e decidir entre PBKDF2 nativo via WebCrypto, menos iterações com justificativa ou plano pago (nova decisão).
- O runtime real do Workers não foi verificado: `batch` com `to_js`, conversão de `first()` e `bind` sem `None` só foram testados com o D1 falso em SQLite.
- CSRF depende de `SameSite=Lax` e de não haver rotas de escrita via GET. Se o site ficar em outro domínio que a API, conferir CORS e `SameSite` na 03-03.
- Não há limite de tentativas de login (força bruta); fica para a fase 4 (segurança e resistência a falhas).
- "Esqueci a senha" e convites por e-mail ficam pendentes até haver serviço de e-mail (D-008).
- `/health/bindings` ainda confere só as 7 tabelas da 0001, não `sessions`.

## Como testar

Em `backend/`:

```powershell
uv run --locked pytest -q -s
```

```powershell
uv lock --check
```

**Resultado observado em 2026-12-08:**
- `54 passed, 1 warning in 2.35s`. Destes, 43 testes estão em `tests/test_identity_sessions.py`; os demais são das tarefas anteriores. O aviso é a depreciação do `httpx` no `TestClient` do Starlette, sem relação com esta tarefa.
- O teste de custo imprimiu `PBKDF2 600000 iterações: 205 ms`.
- `uv lock --check` resolveu 35 pacotes sem erro.
- Nesta máquina, o `uv` falha ao baixar o Python 3.13 de `.python-version` (falta o diretório `cpython-3.13.18`). Por isso os dois comandos rodaram com `--python` apontando o Python 3.12.16 já instalado pelo uv, com o mesmo `uv.lock`. A CI usa a sua própria versão.
- O frontend não foi alterado, então os comandos `npm` não se aplicam.

**Prova de que os testes de rota pegam rota esquecida:** uma rota `GET /leak/{member_id}` sem `require_actor`, adicionada em memória, fez falhar `test_t019_every_commerce_route_requires_session` e `test_t019_cross_commerce_access_by_id_is_denied_on_every_route` (2 falhas, 39 passaram; prova feita antes dos 2 testes de falha do banco).

### Como cada item foi comprovado

Os nomes abaixo são funções de `tests/test_identity_sessions.py`.

| Item | Teste(s) | Situação |
|---|---|---|
| Unidade · ator e comércio | `test_unit_actor_is_immutable_and_carries_commerce`, `test_unit_normalize_email` (7 casos), `test_unit_password_rules_and_tokens`, `test_d008_password_hash_roundtrip_and_never_stores_plain_text` | Comprovado |
| Integração · sessões e D1 | Todos os testes com a fixture `world`: aplicam `0001` e `0002` num SQLite com a interface do D1 (`prepare/bind/first/run/batch`) e recusam `None` em `bind` | Comprovado com D1 simulado; D1 real não verificado |
| Cadastro válido, cookie e e-mail normalizado | `test_fr01_signup_sets_secure_session_cookie` (`" Ana@Exemplo.com "` vira `ana@exemplo.com`) | Comprovado |
| Corrida de e-mail duplicado ainda responde 409; outra falha do D1 responde 500, não 409 | `test_fr01_signup_race_on_same_email_still_returns_409` (checagem prévia contornada, o índice único decide e o batch é desfeito), `test_signup_other_db_failure_is_not_reported_as_409` | Comprovado com D1 simulado. O texto do erro do D1 real (`UNIQUE constraint failed: members.email`) não foi verificado |
| Cadastro com e-mail duplicado (inclusive em outra caixa) ou senha curta | `test_fr01_signup_rejects_duplicate_email_and_weak_password` | Comprovado |
| Cadastro com campo faltando, nome em branco, e-mail inválido ou senha longa demais | `test_fr01_signup_rejects_missing_or_invalid_fields` (6 casos): responde 422, não cria comércio nem cookie | Comprovado |
| Senha nunca em resposta, banco ou log; guarda-se o hash | `test_fr01_password_never_in_db_responses_or_logs` (dump completo do banco, respostas de cadastro e login e `caplog` em DEBUG) | Comprovado |
| Login certo, senha errada, e-mail inexistente com a mesma mensagem | `test_fr01_login_logout_and_session` | Comprovado |
| Login com campo faltando | `test_fr01_login_rejects_missing_fields` (4 casos): responde 401 ou 422, sem cookie | Comprovado |
| Gerente e funcionário entram e saem (FR-01) | `test_fr01_manager_and_staff_can_log_in_and_out`. Os integrantes são inseridos direto no banco, porque convites são da 03-02 | Comprovado |
| Cookie `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, `Max-Age=43200` | `test_fr01_signup_sets_secure_session_cookie` | Comprovado |
| Banco guarda o hash do token, não o token | `test_d008_session_table_stores_only_token_hash`, `test_t019_session_hash_from_db_is_not_a_valid_cookie` | Comprovado |
| Sessão expirada recusada, com relógio controlado | `test_fr01_session_expires_after_ttl` (vale 1 s antes do prazo e falha no prazo) | Comprovado |
| Mesmo cookie recusado após logout | `test_fr01_login_logout_and_session` (token reapresentado após o logout) | Comprovado |
| Token aleatório ou adulterado recusado | `test_t019_random_or_tampered_token_is_rejected` (4 casos, inclusive o token real com um caractere trocado) | Comprovado |
| Sem cookie responde 401 | `test_t019_every_commerce_route_requires_session` (todas as rotas) | Comprovado |
| Integrante desativado perde a sessão e o login | `test_fr01_disabled_member_loses_session` | Comprovado |
| Acesso cruzado por ID em toda rota responde 403/404 sem vazar dados (FR-02, NFR-06) | `test_t019_cross_commerce_access_by_id_is_denied_on_every_route`, `test_t019_store_member_lookup_is_scoped_by_commerce` | Comprovado nas rotas existentes. Avaliações, respostas e configurações ainda não têm rota; quando tiverem, entram automaticamente nesse teste |
| `commerce_id` na query, no header ou no corpo é ignorado | `test_t019_commerce_comes_from_session_not_from_browser` (query e header), `test_t019_cross_commerce_access_by_id_is_denied_on_every_route` (query e header em toda rota), `test_t019_commerce_id_in_body_does_not_switch_commerce` (corpo de login e cadastro) | Comprovado |
| Rota nova sem proteção faz o teste falhar | Os dois testes que percorrem o OpenAPI, mais a prova com a rota vazada acima | Comprovado; rota com `include_in_schema=False` escaparia da varredura e exige revisão |
| Transporte (NFR-06) | `test_nfr06_cookie_is_not_sent_over_plain_http`: com `Secure`, o cliente não envia a sessão por HTTP e recebe 401 | O que o código cobre está comprovado. Redirecionamento para HTTPS, TLS e HSTS ficam na Cloudflare e **não foram verificados** (sem deploy) |
| Ponta a ponta com duas contas | `test_e2e_two_accounts_signup_login_cross_access_logout`: cadastro, logout, novo login, acesso cruzado nos dois sentidos e logout independente | Comprovado na API em processo; navegador e Worker reais não verificados |

**Não verificado:** execução no Python Worker real e no D1 real (`batch` com `to_js` no Pyodide), CPU do login no Workers Free, HTTPS de ponta a ponta na prévia e frontend (não alterado).
