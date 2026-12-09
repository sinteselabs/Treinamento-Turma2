# Sessão 2026-12-08 · 03-01 Contas, sessões e isolamento por comércio

- **Issue:** #8 · **Branch:** `claude/feat-03-01-contas-comercios-6ff246` · **Situação:** implementação local validada; push, PR, revisão e CI pendentes de autorização.
- **Decisão:** o método de login estava "a decidir". A pessoa escolheu e-mail e senha (D-008); link mágico e "entrar com Google" ficaram como alternativas, e "esqueci a senha" e convites por e-mail ficaram pendentes até haver serviço de e-mail.
- **Mudanças:** migração `0002_sessions.sql`, `domain/identity.py`, `adapters/d1_identity.py`, `api/identity.py`, inclusão do router em `main.py` e `tests/test_identity_sessions.py`. Spec, mapa do código, T-019 e D-008 atualizados.
- **Verificação:** `uv run --locked --python <3.12.16> pytest -q -s` → 54 passaram (43 do arquivo de identidade). Uma rota vazada temporária fez falhar os dois testes de T-019 que percorrem todas as rotas. PBKDF2 com 600 mil iterações: cerca de 184–203 ms em CPython local; `uv lock --check` ok.
- **Não verificado:** Worker e D1 reais, CPU no Workers Free (a equipe não fará deploy agora) e HTTPS de ponta a ponta.
- **Achado de ambiente:** o `uv` desta máquina falha ao instalar o Python 3.13 de `.python-version` (falta o diretório `cpython-3.13.18`); a suíte foi rodada com o Python 3.12.16 já instalado pelo uv.
- **Riscos para a revisão:** hash bem acima de 10 ms de CPU; e-mail único global (pressuposto); sem limite de tentativas de login; `batch`/`to_js` não testados no Pyodide.
