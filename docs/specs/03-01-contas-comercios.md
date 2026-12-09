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
- O cadastro responde 409 para e-mail já usado, o que revela que o e-mail tem conta. Isso é aceito no cadastro, mas não no login.

**Limites e riscos**
- **CPU:** o hash com 600 mil iterações levou cerca de 184 ms em CPython nativo nesta máquina, muito acima dos 10 ms de CPU por invocação do Workers Free (D-005), e no Pyodide tende a ser mais lento. O limite de CPU real não foi verificado, porque a equipe não fará deploy agora. Antes do piloto, medir na prévia e decidir entre PBKDF2 nativo via WebCrypto, menos iterações com justificativa ou plano pago (nova decisão).
- O runtime real do Workers não foi verificado: `batch` com `to_js`, conversão de `first()` e `bind` sem `None` só foram testados com o D1 falso em SQLite.
- CSRF depende de `SameSite=Lax` e de não haver rotas de escrita via GET. Se o site ficar em outro domínio que a API, conferir CORS e `SameSite` na 03-03.
- Não há limite de tentativas de login (força bruta); fica para a fase 4 (segurança e resistência a falhas).
- "Esqueci a senha" e convites por e-mail ficam pendentes até haver serviço de e-mail (D-008).
- `/health/bindings` ainda confere só as 7 tabelas da 0001, não `sessions`.

## Como testar

Em `backend/`:

```powershell
uv run --locked --python <caminho do Python 3.12> pytest -q -s
```

**Resultado observado em 2026-12-08:** 23 testes passaram, 13 deles novos em `tests/test_identity_sessions.py`. O teste de custo imprimiu `PBKDF2 600000 iterações: 184 ms`. Nesta máquina, o `uv` falhou ao baixar o Python 3.13 de `.python-version` (erro do diretório `cpython-3.13.18`), então a suíte rodou no Python 3.12.16 com o mesmo `uv.lock` (`--locked`). A CI roda com a versão própria.

**O que cada critério comprova (T-019)**
- **Isolamento:** `test_t019_every_commerce_route_requires_session` percorre todas as rotas do OpenAPI e exige 401 sem sessão. `test_t019_cross_commerce_access_by_id_is_denied_on_every_route` chama toda rota com a sessão de A e os IDs de B (no caminho e em `?commerce_id=`) e exige que nada de B apareça. Também há os testes de `commerce_id` vindo só da sessão e da consulta escopada no adaptador.
- **Prova manual dos testes de rota:** uma rota `GET /leak/{member_id}` sem `require_actor`, adicionada em memória, fez os dois testes acima falharem.
- **Login, logout e expiração:** `test_fr01_login_logout_and_session` cobre o token revogado após o logout. `test_fr01_session_expires_after_ttl` vale 1 s antes do prazo e falha no prazo. `test_fr01_signup_sets_secure_session_cookie` confere os atributos do cookie. Os demais cobrem duplicidade, senha fraca e integrante desativado.

**Não verificado:** execução no Python Worker real e no D1 real, CPU do login no Workers Free, HTTPS de ponta a ponta na prévia e frontend (não alterado).
