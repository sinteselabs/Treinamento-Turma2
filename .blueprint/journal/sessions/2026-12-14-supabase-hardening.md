# Hardening pós-pilha Supabase (D-010, T-028, T-029)

**Data:** 2026-12-14
**Branch:** `fix/supabase-stack-hardening`

## Contexto

Após revisar e integrar a pilha de migração para Supabase (`#48` a `#58`), consolidamos em uma entrega incremental os ajustes de segurança de UI, permissões iniciais do proprietário, CI PostgreSQL e sincronização documental apontados na revisão, sem forçar rebase em cascata nas branches anteriores.

## Mudanças realizadas

- **Frontend Auth e Onboarding (`frontend/src/AuthPanel.tsx`, `frontend/src/CommercePanel.tsx`, `frontend/src/App.test.jsx`):**
  - Limpeza da senha em memória (`setPassword('')`) após login/cadastro, ao alternar modos e sempre que a sessão encerra (`signOut` / `nextSession === null`), impedindo que o campo de senha reapareça preenchido após logout em dispositivo compartilhado (`T-029`).
  - Tratamento de falha/rate-limit no `resetPasswordForEmail` sem enumerar contas, reset de `CommercePanel` por `key={session.user.id}` e mapeamento de códigos SQLSTATE (`23505`, `28000`) da RPC `create_commerce` para mensagens em `pt-BR` (`D-006`), com validação de campos com apenas espaços.
- **PostgreSQL e RLS (`supabase/migrations/20261214200000_hardening_owner_permissions.sql`, `supabase/tests/onboarding.sql`):**
  - `ALTER DEFAULT PRIVILEGES REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated` (global para funções criadas pela role das migrações, já que o PostgreSQL ignora `REVOKE` *per-schema* do default global `PUBLIC`) para evitar exposição acidental de futuras funções auxiliares.
  - Atualização de `public.create_commerce` para gravar as seis permissões explícitas (`can_* = true`) e `granted_by_member_id` para o `owner` em `public.member_permissions`.
- **CI e script local (`supabase/tests/run-local.ps1`, `.github/workflows/ci.yml`):**
  - Alinhamento da imagem de CI para `postgres:17` (compatível com Supabase hospedado) e substituição da lista manual de migrações por iteração ordenada sobre `supabase/migrations/*.sql`.
- **Documentação Blueprint (`AGENTS.md`, `docs/code-roadmap.md`):**
  - Sincronização de `D-010`, `D-006`, `D-007` e comandos reais de validação em `AGENTS.md` e `docs/code-roadmap.md`.

## Validação e limites

- Executados `npm run test`, `npm run typecheck`, `npm run lint` e `npm run build` em `frontend/`, além de `uv lock --check` e `uv run --locked pytest` em `backend/` e `npx --yes blueprintlabs@0.4.1 check`.
- O binário local do PostgreSQL CLI não está instalado neste ambiente Windows; a execução de `supabase/migrations/*.sql` + `rls.sql` + `onboarding.sql` em `postgres:17` fica a cargo do job `PostgreSQL · schema, RLS & onboarding (T-028/T-029)` no CI da PR (não verificado localmente).
