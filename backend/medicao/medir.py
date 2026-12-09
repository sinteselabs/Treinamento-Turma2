"""Mede tempos e confere o fluxo de login no servidor local da Cloudflare.

Uso (com `pywrangler dev` rodando, veja o README):
    python medicao/medir.py            # padrão: http://127.0.0.1:8787
    python medicao/medir.py http://127.0.0.1:8788
Os tempos são medidos de fora (ida e volta HTTP local). O log do `pywrangler dev`
mostra também o tempo de cada chamada no servidor, ex.: "GET /bench/noop 200 OK (10ms)".
"""
import json
import random
import statistics
import sys
import time
import urllib.error
import urllib.request

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")  # acentos no terminal do Windows

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8787"


def chamar(metodo, caminho, corpo=None, cookie=None):
    dados = json.dumps(corpo).encode() if corpo is not None else None
    req = urllib.request.Request(BASE + caminho, data=dados, method=metodo)
    req.add_header("content-type", "application/json")
    if cookie:
        req.add_header("Cookie", f"mesa10_session={cookie}")
    inicio = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            status, texto, headers = resp.status, resp.read().decode(), resp.headers
    except urllib.error.HTTPError as erro:
        status, texto, headers = erro.code, erro.read().decode(), erro.headers
    ms = (time.perf_counter() - inicio) * 1000
    novo = None
    for valor in headers.get_all("Set-Cookie") or []:
        if valor.startswith("mesa10_session=") and "Max-Age=0" not in valor:
            novo = valor.split(";", 1)[0].split("=", 1)[1]
    return status, texto, ms, novo


def medir(nome, caminho, vezes):
    chamar("GET", caminho)  # aquecimento
    tempos, status = [], None
    for _ in range(vezes):
        status, _, ms, _ = chamar("GET", caminho)
        tempos.append(ms)
    print(f"  {nome:<34} status {status}  mediana {statistics.median(tempos):7.1f} ms")


print(f"Servidor: {BASE}\n\n1) Tempos por chamada (ida e volta local)")
medir("rota vazia do FastAPI", "/bench/noop", 10)
medir("hash Python (esperado: erro 500)", "/bench/py?it=100000", 3)
for it in (10_000, 100_000, 600_000):
    medir(f"hash nativo WebCrypto {it // 1000} mil", f"/bench/webcrypto?it={it}", 3 if it == 600_000 else 5)

print("\n2) Fluxo de login (03-01)")
n = random.randint(1000, 9999)
ea, eb = f"dono.a.{n}@exemplo.com", f"dono.b.{n}@exemplo.com"
falhas = 0


def confere(descricao, esperado, obtido, ms):
    global falhas
    ok = esperado == obtido
    falhas += not ok
    print(f"  {'OK ' if ok else 'ERRO'} {descricao:<46} {obtido} (esperado {esperado})  {ms:6.0f} ms")


s, t, ms, ca = chamar("POST", "/auth/signup", {"commerce_name": "Padaria A", "owner_name": "Ana", "email": ea, "password": "senha-forte-123"})
confere("cadastro do comércio A", 201, s, ms)
membro_a = json.loads(t)["member"]["id"] if s == 201 else ""
s, t, ms, cb = chamar("POST", "/auth/signup", {"commerce_name": "Bar B", "owner_name": "Bruno", "email": eb, "password": "senha-forte-456"})
confere("cadastro do comércio B", 201, s, ms)
membro_b = json.loads(t)["member"]["id"] if s == 201 else ""
s, _, ms, _ = chamar("POST", "/auth/signup", {"commerce_name": "X", "owner_name": "X", "email": ea, "password": "senha-forte-789"})
confere("e-mail duplicado", 409, s, ms)
s, _, ms, _ = chamar("POST", "/auth/login", {"email": ea, "password": "errada-errada"})
confere("login com senha errada", 401, s, ms)
s, _, ms, _ = chamar("POST", "/auth/login", {"email": "ninguem@exemplo.com", "password": "errada-errada"})
confere("login com e-mail inexistente", 401, s, ms)
s, _, ms, c = chamar("POST", "/auth/login", {"email": f"  {ea.upper()} ", "password": "senha-forte-123"})
confere("login certo (e-mail em maiúsculas)", 200, s, ms)
s, _, ms, _ = chamar("GET", "/auth/session", cookie=c)
confere("ler a própria sessão", 200, s, ms)
s, _, ms, _ = chamar("GET", f"/members/{membro_a}", cookie=c)
confere("A lê o próprio integrante", 200, s, ms)
s, _, ms, _ = chamar("GET", f"/members/{membro_b}", cookie=c)
confere("A lê integrante do comércio B", 404, s, ms)
s, _, ms, _ = chamar("GET", "/auth/session")
confere("sem cookie", 401, s, ms)
s, _, ms, _ = chamar("GET", "/auth/session", cookie=(c or "") + "x")
confere("token adulterado", 401, s, ms)
s, _, ms, _ = chamar("POST", "/auth/logout", cookie=c)
confere("logout", 204, s, ms)
s, _, ms, _ = chamar("GET", "/auth/session", cookie=c)
confere("sessão depois do logout", 401, s, ms)

print(f"\nResultado: {'tudo certo' if falhas == 0 else f'{falhas} falha(s)'}")
sys.exit(1 if falhas else 0)
