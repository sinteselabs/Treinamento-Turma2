# Contas e isolamento entre comércios

**Fase:** 3 · Produto web · **Situação:** em implementação · **Precisa de:** 01-08 e D-010 · **Issue:** [#8](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/8)

## O que faz

Cadastro de comércio, login/logout e sessão que limita dados ao comércio autenticado.

## O que não faz

Convites e seis permissões entram em 03-02.

## Concluída quando

- [ ] Dois comércios não acessam dados um do outro por ID.
- [ ] Login/logout e expiração funcionam.

## Testes

- Unidade: ator e comércio. Integração: sessões e D1. Ponta a ponta: duas contas.
- **Linhas do plano de testes:** T-019

## Como será construída

- **Abordagem e interface:** Supabase Auth identifica a pessoa; `members` e RLS determinam o comércio e as permissões atuais. O `commerce_id` enviado pelo navegador nunca é autoridade. Login Google no Mesa10 é distinto do OAuth Google Business Profile.
- **Risco:** Rota esquecida pode expor outro comércio; teste cruzado em toda rota.

## Onde no código

backend/app/api/, backend/app/domain/, backend/app/adapters/, backend/migrations/, tests/ (áreas planejadas).

## Origem

FR-01, FR-02, NFR-06.

## Resultado da entrega

Parcial: o site recebeu cliente Supabase com chave publicável e fluxos de e-mail/senha, Google, recuperação e logout. A migração `create_commerce` prepara o cadastro atômico de comércio, dono, permissões iniciais e configuração desativada; exige conta Auth com e-mail confirmado, valida nomes e limita a uma criação como dono por conta. A tela autenticada lista somente comércios que o RLS permite ler e chama a função quando não há vínculo. Convite, funções de produto e prova com Supabase hospedado seguem pendentes; esta spec não está concluída.

### Conexão local à prévia em 16/12/2026

O cliente Vite usa as duas variáveis públicas de `frontend/.env.local`, ignorado pelo Git. Com a CLI nas dependências de desenvolvimento, seguir o [roteiro de prévia](../playbooks/supabase-preview.md). Em `frontend/`, executar `npm run dev` e conferir a tela de entrada. Sem sessão, consultas por ID a `commerces`, `members` e `reviews` retornaram HTTP 401 e código 42501, sem expor linhas. A função de saúde retornou 200. T-019 e T-029 ainda exigem validação autenticada entre duas contas.

Hardening complementar (PR #59):
- `AuthPanel` limpa a senha em memória após login/cadastro, ao alternar modo e no encerramento da sessão (`signOut`), e trata falhas/rate-limit de recuperação sem enumerar contas.
- `CommercePanel` valida campos com apenas espaços antes da RPC, diferencia erros SQLSTATE (`23505` e `28000`) da mensagem de e-mail não confirmado e isola estado por usuário (`key={session.user.id}`).
- A migração `20261214200000_hardening_owner_permissions.sql` aplica `ALTER DEFAULT PRIVILEGES REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated`, atualiza `public.create_commerce` para gravar as seis flags `can_* = true` e `granted_by_member_id` para novos donos, e executa backfill idempotente para donos já existentes em `public.member_permissions` sem alterar `manager` ou `staff`.
- CI e `supabase/tests/run-local.ps1` foram alinhados ao PostgreSQL 17 com iteração ordenada sobre `supabase/migrations/*.sql`.

## Como testar

`npm run typecheck`, `npm run lint`, `npm run test` e `npm run build` passaram em `frontend/`; `npm audit --omit=dev --audit-level=high` encontrou zero vulnerabilidades. Login/cadastro/Google/recuperação não foram executados contra Supabase real: exigem URL, chave publicável, SMTP, provedor Google e redirects permitidos no projeto de prévia.

`supabase/tests/run-local.ps1` aplica as migrações em ordem em PostgreSQL 17+ descartável e executa `rls.sql` e `onboarding.sql`: e-mail não confirmado é recusado, o cadastro cria os quatro registros relacionados com as seis flags do dono ativas, o backfill atualiza donos legados sem alterar `staff`, novas funções em `private.*` não vazam `EXECUTE`, segunda criação é recusada e outra conta não lê o comércio. O mesmo roteiro roda no job `PostgreSQL · schema, RLS & onboarding (T-028/T-029)` no CI. A execução local do PostgreSQL não foi verificada nesta máquina (sem `psql`/`initdb` instalados); o backfill e a integração com Auth hospedado dependem da validação no CI e no projeto Supabase de prévia.

Após integrar o frontend e o hardening do PR #59, `npm run typecheck`, `npm run lint`, `npm run test` e `npm run build` passaram (incluindo os novos testes unitários em `frontend/src/App.test.jsx`). O fluxo completo no navegador depende do projeto Supabase de prévia e segue não verificado.
