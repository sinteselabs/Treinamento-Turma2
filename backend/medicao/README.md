# Medição de CPU do login (experimento)

> **Branch de experimento `exp/medicao-cpu-login`. Nunca integrar na `main`.** Ela parte da 03-01 (PR #37) e acrescenta rotas de medição (`app/bench.py`).

## Para que serve
O plano gratuito da Cloudflare (Workers Free) permite **10 ms de CPU por chamada**. Aqui a API roda no **servidor local da própria Cloudflare** (`workerd`, com o mesmo Python adaptado, o Pyodide) para medir:

- uma rota vazia do FastAPI;
- o hash de senha em Python (`hashlib.pbkdf2_hmac`), que **não existe** no Pyodide e por isso dá erro 500;
- o hash nativo da Cloudflare (WebCrypto PBKDF2) com 10 mil, 100 mil e 600 mil iterações;
- o fluxo de login da 03-01 de ponta a ponta, com o D1 local.

Nada é publicado e não é preciso conta nem pagamento.

## Pré-requisitos
- Node.js 20 ou mais recente (para o `npx wrangler`).
- [uv](https://docs.astral.sh/uv/) e Python 3.13.

## Passo a passo (na pasta `backend/`)
1. Instale as dependências, incluindo as do Worker:
   ```bash
   uv sync --group worker
   ```
   No Windows, se aparecer erro de *hardlink*, rode antes `set UV_LINK_MODE=copy` (cmd) ou `$env:UV_LINK_MODE="copy"` (PowerShell).
2. Gere a configuração local, sem o Workers AI:
   ```bash
   python medicao/preparar.py
   ```
3. Crie as tabelas no banco D1 local:
   ```bash
   npx --yes wrangler@4 d1 migrations apply DB --local -c wrangler.local.jsonc
   ```
4. Suba o servidor local. Ele fica rodando, então deixe este terminal aberto:
   ```bash
   uv run --group worker pywrangler dev -c wrangler.local.jsonc --port 8787
   ```
   Espere aparecer `Ready on http://127.0.0.1:8787`. Na primeira vez demora alguns minutos, porque baixa o runtime.
5. Em **outro terminal**, também na pasta `backend/`:
   ```bash
   python medicao/medir.py
   ```

## O que esperar
Resultado de referência, medido em 2026-12-08 num notebook com Windows. O número muda conforme a máquina.

| Chamada | Tempo por chamada |
|---|---|
| Rota vazia do FastAPI | cerca de 10 ms |
| Hash Python (`hashlib`) | erro 500: a função não existe no Pyodide |
| Hash nativo, 10 mil iterações | cerca de 13 ms |
| Hash nativo, 100 mil iterações | cerca de 50 ms |
| Hash nativo, 600 mil iterações (usado na 03-01) | cerca de 400 ms |

No fluxo de login, todas as linhas devem sair `OK`.

## Limites desta medição
- O limite de 10 ms **não é aplicado** localmente. Os números são estimativas.
- O tempo medido é o tempo total de cada chamada, que inclui um pouco de rede local. O log do servidor (passo 4) também mostra o tempo de cada chamada, por exemplo `GET /bench/noop 200 OK (10ms)`.
- O número definitivo só sai numa conta Cloudflare real, com o Worker publicado e o painel de métricas ou o `wrangler tail`.
