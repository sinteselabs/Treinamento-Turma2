# 02-01 · Leitura Google simulada (#4)

Em 16/12/2026, o adaptador passou a usar o marco `connected_at` e cursor com microssegundos e desempate por ID. Falhas simuladas retornam códigos curtos. T-007 passou localmente com 13 testes Deno, incluindo vínculo da conta e rejeição de token inválido. A persistência de sincronização e a execução hospedada seguem sem comprovação.

Revisão · 14 testes Deno, lint e tipos passaram. CI ampliado. POST limitado a 100 itens, sem injeção externa de cenários. JWT exigido no gateway. O marco ainda vem da entrada sintética. Vínculo, persistência e prévia hospedada não verificados.
