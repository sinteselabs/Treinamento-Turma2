# 02-01 · Leitura Google simulada (#4)

PR #66 · O POST fixa comércio, conta e ativação da demonstração no servidor. Testes rejeitam substituição pela raiz ou conexão, distinguem token expirado, verificam o corte estrito e preservam o cursor terminal.

Em 16/12/2026, 16 testes do canal, tipos e lint passaram com Deno 2.9.9. O gateway exige JWT. A autorização de dados do produto, a persistência e a prévia hospedada seguem sem verificação. Não houve leitura externa.
