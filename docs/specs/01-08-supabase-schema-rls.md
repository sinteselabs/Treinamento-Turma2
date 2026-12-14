# Esquema PostgreSQL e isolamento de leitura

**Fase:** 1 · Migração D-010 · **Situação:** em implementação · **Precisa de:** D-010 / PR #48 · **Issue:** [#49](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/49)

## O que faz

Porta as sete entidades do D1 para PostgreSQL, vincula integrantes a `auth.users` e restringe leituras pelo navegador a integrantes ativos e às permissões concedidas. Não move dados existentes nem ativa o Supabase remoto.

## O que não faz

Não implementa cadastro, login, convite, funções de escrita ou conexão de canais. Não remove a prévia Cloudflare. A integração real de Auth e os demais critérios de T-029 ficam para 03-01/03-02.

## Concluída quando

- [x] As sete tabelas e restrições fundamentais aplicam em PostgreSQL descartável, sem `password_hash` local.
- [ ] Leitura de avaliações cruza apenas o comércio e a permissão atual; usuário desabilitado perde acesso (PR seguinte).
- [ ] Credenciais de canal e escrita direta não são concedidas ao papel `authenticated` (PR seguinte).
- [ ] Revisão por outra pessoa e CI verde antes de integrar.

## Testes

O esquema inicial foi aplicado em PostgreSQL 18 descartável durante o desenvolvimento. O PR seguinte entregará um executor repetível e testes RLS; T-028/T-029 permanecem parciais.

## Riscos e próximos contratos

O teste local simula `auth.uid()` e `auth.users`; a aplicação no Supabase hospedado, convites, JWT, funções com credencial administrativa e migração/rollback de dados reais não foram verificados. Este PR de esquema não habilita a API de dados: as políticas RLS são exigidas antes de qualquer deploy acessível. Escritas futuras devem passar por funções que autorizem a pessoa e o comércio antes de usar chave administrativa.

## Onde no código

`supabase/migrations/`; mapa em `docs/code-roadmap.md`.

## Origem

D-010, FR-01–04, NFR-06, T-028/T-029, issue #49.
