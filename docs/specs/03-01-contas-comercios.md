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

## Como testar

`npm run typecheck`, `npm run lint`, `npm run test` e `npm run build` passaram em `frontend/`; `npm audit --omit=dev --audit-level=high` encontrou zero vulnerabilidades. Login/cadastro/Google/recuperação não foram executados contra Supabase real: exigem URL, chave publicável, SMTP, provedor Google e redirects permitidos no projeto de prévia.

`supabase/tests/run-local.ps1` aplica a nova migração em PostgreSQL 18 descartável e executa `onboarding.sql`: e-mail não confirmado é recusado, o cadastro cria os quatro registros relacionados, segunda criação é recusada e outra conta não lê o comércio. O mesmo roteiro está no CI. A integração com Auth hospedado ainda não foi medida.

Após integrar o frontend, `npm run typecheck`, `npm run lint`, `npm run test` e `npm run build` passaram. O teste de interface existente cobre somente a tela inicial; o fluxo de cadastro no navegador depende do projeto Supabase de prévia e segue não verificado.
