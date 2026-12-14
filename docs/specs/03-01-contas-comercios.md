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

Parcial: o site recebeu cliente Supabase com chave publicável e fluxos de e-mail/senha, Google, recuperação e logout. A tela autenticada informa que falta vincular o comércio. Cadastro do comércio, convite, autorização de funções e prova com Supabase hospedado seguem pendentes; esta spec não está concluída.

## Como testar

`npm run typecheck`, `npm run lint`, `npm run test` e `npm run build` passaram em `frontend/`; `npm audit --omit=dev --audit-level=high` encontrou zero vulnerabilidades. Login/cadastro/Google/recuperação não foram executados contra Supabase real: exigem URL, chave publicável, SMTP, provedor Google e redirects permitidos no projeto de prévia.
