"""Gera backend/wrangler.local.jsonc: cópia do wrangler.jsonc sem o Workers AI.

O binding "ai" só existe nos servidores da Cloudflare e faz o `pywrangler dev`
pedir credencial. Sem ele, tudo roda localmente, sem conta e sem custo.
O arquivo fica em backend/ (o pywrangler procura as bibliotecas ao lado da
configuração) e é ignorado pelo Git (backend/.gitignore).
"""
import re
from pathlib import Path

backend = Path(__file__).resolve().parent.parent
texto = (backend / "wrangler.jsonc").read_text(encoding="utf-8")
texto = re.sub(r'"ai":\s*\{\s*"binding":\s*"AI"\s*\},?', "", texto)
saida = backend / "wrangler.local.jsonc"
saida.write_text(texto, encoding="utf-8")
print(f"Gerado: {saida}")
