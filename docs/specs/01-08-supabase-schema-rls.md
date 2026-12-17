# Esquema PostgreSQL e isolamento de leitura

**Fase:** 1 · Migração D-010 · **Situação:** integrada (issue #49 fechada); Auth hospedado pendente em T-029 · **Precisa de:** D-010 / PR #48 · **Issue:** [#49](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/49)

## O que faz

Porta as sete entidades do D1 para PostgreSQL, vincula integrantes a `auth.users` e restringe leituras pelo navegador a integrantes ativos e às permissões concedidas. Não move dados existentes nem ativa o Supabase remoto.

## O que não faz

Não implementa cadastro, login, convite, funções de escrita ou conexão de canais. Não remove a prévia Cloudflare. A integração real de Auth e os demais critérios de T-029 ficam para 03-01/03-02.

## Concluída quando

- [x] As sete tabelas e restrições fundamentais aplicam em PostgreSQL descartável, sem `password_hash` local.
- [x] Leitura de avaliações cruza apenas o comércio e a permissão atual; usuário desabilitado perde acesso.
- [x] Credenciais de canal e escrita direta não são concedidas ao papel `authenticated`.
- [ ] Revisão por outra pessoa e CI verde antes de integrar.

## Testes

`supabase/tests/run-local.ps1` em PowerShell com PostgreSQL 18 CLI no PATH: aplicou as duas migrações e executou `supabase/tests/rls.sql` em cluster descartável; saída `PostgreSQL migrations and RLS tests passed`. Verificou dois comércios, proprietário, integrante com uma permissão, cinco ações negadas, ação desconhecida negada, revogação e ausência de acesso à tabela de credenciais. T-028 e T-029 permanecem parciais no plano de testes porque não há ambiente Supabase nem funções de produto.

O workflow `CI da Aplicação` agora inclui um job PostgreSQL com o mesmo bootstrap de teste. A execução no GitHub ainda deve ser observada antes do merge.

## Riscos e próximos contratos

O teste local simula `auth.uid()` e `auth.users`; a aplicação no Supabase hospedado, convites, JWT, funções com credencial administrativa e migração/rollback de dados reais não foram verificados. RLS controla as leituras de `commerces`, `members`, `member_permissions`, `reviews`, `responses` e `automation_configs`. `channel_connections` não é exposta. Escritas futuras devem passar por funções que autorizem a pessoa e o comércio antes de usar chave administrativa.

## Onde no código

`supabase/migrations/`, `supabase/tests/`; mapa em `docs/code-roadmap.md`.

## Origem

D-010, FR-01–04, NFR-06, T-028/T-029, issue #49.
