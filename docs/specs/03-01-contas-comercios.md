# Contas e isolamento entre comércios

**Fase:** 3 · Produto web · **Situação:** em implementação · **Precisa de:** 01-08 e D-010 · **Issue:** [#8](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/8)

## O que faz

Cadastro de comércio, login/logout e sessão que limita dados ao comércio autenticado.

## O que não faz

Convites e seis permissões entram em 03-02.

## Concluída quando

- [x] Dois comércios não acessam dados um do outro por ID.
- [ ] Login/logout e expiração funcionam.

## Testes

- Relógio e cliente Supabase Auth simulados em AuthPanel.test.jsx. PostgreSQL com RLS em rls.sql. Ponta a ponta com duas contas na prévia.
- **Linhas do plano de testes:** T-019

## Como será construída

- **Abordagem e interface:** Supabase Auth identifica a pessoa; `members` e RLS determinam o comércio e as permissões atuais. O `commerce_id` enviado pelo navegador nunca é autoridade. Login Google no Mesa10 é distinto do OAuth Google Business Profile.
- **Risco:** Rota esquecida pode expor outro comércio; teste cruzado em toda rota.

## Onde no código

`frontend/src/{supabase.ts,AuthPanel.tsx,AuthPanel.test.jsx,AppShell.tsx,CommercePanel.tsx}`, `supabase/migrations/` e `supabase/tests/`.

## Origem

FR-01, FR-02, NFR-06.

## Resultado da entrega

Parcial: o site recebeu cliente Supabase com chave publicável e fluxos de e-mail/senha, Google, recuperação e logout. A migração `create_commerce` prepara o cadastro atômico de comércio, dono, permissões iniciais e configuração desativada; exige conta Auth com e-mail confirmado, valida nomes e limita a uma criação como dono por conta. A tela autenticada lista somente comércios que o RLS permite ler e chama a função quando não há vínculo. A prova com Supabase hospedado segue pendente; esta spec não está concluída.

### Conexão local à prévia em 16/12/2026

O cliente Vite usa as duas variáveis públicas de `frontend/.env.local`, ignorado pelo Git. Com a CLI nas dependências de desenvolvimento, seguir o [roteiro de prévia](../playbooks/supabase-preview.md). Em `frontend/`, executar `npm run dev` e conferir a tela de entrada. Sem sessão, consultas por ID a `commerces`, `members` e `reviews` retornaram HTTP 401 e código 42501, sem expor linhas. A função de saúde retornou 200. T-019 e T-029 ainda exigem validação autenticada entre duas contas.

Hardening complementar (PR #59):
- `AuthPanel` limpa a senha em memória após login/cadastro, ao alternar modo e no encerramento da sessão (`signOut`), e trata falhas/rate-limit de recuperação sem enumerar contas.
- `CommercePanel` valida campos com apenas espaços antes da RPC, diferencia erros SQLSTATE (`23505` e `28000`) da mensagem de e-mail não confirmado e isola estado por usuário (`key={session.user.id}`).
- A migração `20261214200000_hardening_owner_permissions.sql` aplica `ALTER DEFAULT PRIVILEGES REVOKE ALL ON FUNCTIONS FROM PUBLIC, anon, authenticated`, atualiza `public.create_commerce` para gravar as seis flags `can_* = true` e `granted_by_member_id` para novos donos, e executa backfill idempotente para donos já existentes em `public.member_permissions` sem alterar `manager` ou `staff`.
- CI e `supabase/tests/run-local.ps1` foram alinhados ao PostgreSQL 17 com iteração ordenada sobre `supabase/migrations/*.sql`.

## Como testar

`npm run typecheck`, `npm run lint`, `npm run test` e `npm run build` passaram em `frontend/`; `npm audit --omit=dev --audit-level=high` encontrou zero vulnerabilidades. Login/cadastro/Google/recuperação não foram executados contra Supabase real: exigem URL, chave publicável, SMTP, provedor Google e redirects permitidos no projeto de prévia.

`supabase/tests/run-local.ps1` aplica as migrações em ordem em PostgreSQL 17+ descartável e executa `rls.sql` e `onboarding.sql`: e-mail não confirmado é recusado, o cadastro cria os quatro registros relacionados com as seis flags do dono ativas, o backfill atualiza donos legados sem alterar `staff`, novas funções em `private.*` não vazam `EXECUTE`, segunda criação é recusada e outra conta não lê o comércio. O mesmo roteiro roda no job `PostgreSQL · schema, RLS & onboarding (T-028/T-029)` no CI. A integração com Auth hospedado segue pendente.

Após integrar o frontend e o hardening do PR #59, `npm run typecheck`, `npm run lint`, `npm run test` e `npm run build` passaram (incluindo os novos testes unitários em `frontend/src/App.test.jsx`). O fluxo completo no navegador depende do projeto Supabase de prévia e segue não verificado.

### 16/12/2026 · T-019 (#8)

O AuthPanel oculta o conteúdo ao atingir `expires_at` mesmo sem evento. Consulta novamente a sessão e aceita uma renovação válida. Erros e prazos inválidos fecham o acesso. Eventos posteriores invalidam leituras antigas. A renovação da mesma conta não cancela um logout bem-sucedido nem reabre a recuperação concluída. O navegador pode atrasar temporizadores em abas suspensas. A autorização continua dependendo do servidor e da RLS.

Na revisão do PR #75, “Voltar para entrar” em “Definir nova senha” passou a encerrar apenas a sessão local. Se a saída falhar, a recuperação continua restrita e permite tentar de novo. Após a saída, uma renovação atrasada não restaura a sessão. Os testes simulam renovação durante e após o cancelamento, erro e rejeição de signOut. A leitura atrasada usa `new Promise` compatível com Node 20.

Em `frontend/` com Node 22.23.1, passaram `npm ci --offline` (190 pacotes), `npm run test` (42 testes em quatro arquivos), `npm run typecheck`, `npm run lint` e `npm run build` (66 módulos). Na raiz, `deno test supabase/functions` passou com 50 testes e `git diff --check origin/main...HEAD` não apontou problemas. O `blueprint check` informativo apontou referências a decisões substituídas e caminhos ausentes no mapa (`/ai/v1/chat/completions` e `replies.ts`). Na revisão do #75, os 42 testes também passaram em Node 20.19. O Chromium com cliente simulado confirmou que a falha no cancelamento mantém a recuperação restrita e que uma renovação atrasada não restaura a sessão encerrada.

O gestor confirmou migrações, rls.sql, onboarding, team_permissions e channel_connections em PostgreSQL 17 descartável nesta branch. Não repetimos SQL. O teste RLS verifica c1/r1 e c2/r2 nos dois sentidos.

**Prévia vinculada.** Após integrar o #75, `npx --prefix frontend supabase migration list --remote` mostrou as seis versões locais no histórico remoto. Uma consulta com `db query --remote --read-only` encontrou RLS nas sete tabelas públicas e nenhuma concessão direta de INSERT, UPDATE ou DELETE a anon ou authenticated. Na verificação inicial havia zero usuários confirmados e zero comércios. As verificações locais passaram com 42 testes do frontend, tipos, lint, build e 51 testes Deno.

**Roteiro da prova.** Em HTTPS, usar dois perfis de navegador com contas confirmadas A e B, cada uma dona de um comércio distinto com uma avaliação sintética. Com o cliente autenticado de cada conta, consultar `commerces` e `reviews` por cada ID conhecido. Esperar uma linha própria e zero linhas alheias em ambos os sentidos. Conferir renovação automática, impedir a renovação até o vencimento e verificar retorno ao login. Entrar novamente, sair, recarregar e trocar de conta sem reaparecerem dados anteriores.

### Automação de T-019, T-028 e T-029

O cadastro manual com e-mail real foi relatado pela usuária. A consulta agregada encontrou uma conta confirmada e um comércio. A prova de isolamento usou contas sintéticas distintas da conta manual.

O [roteiro de prévia](../playbooks/supabase-preview.md#6-validar-a-8-com-duas-contas-de-teste) descreve a execução opcional. Em `frontend/`, `npm run test` passou com 53 testes, incluindo onze simulações da automação. Passaram tipos, lint e build. A criação e limpeza das avaliações foram exercitadas em PostgreSQL 16 local descartável, incluindo repetir a limpeza de A e preservar B.

### Evidência na prévia hospedada

A execução autorizada em mesa10-preview criou duas contas sintéticas confirmadas, cada uma com seu comércio, uma conexão simulada e uma avaliação. Login, renovação explícita e cadastro passaram em ambas. Cada sessão consultou seu comércio e sua avaliação por ID. Consultas cruzadas voltaram vazias nos dois sentidos. As tentativas de atualização cruzada não devolveram linhas alteradas. A RPC de conexões aceitou o proprietário e recusou a outra conta com 42501. Após sair de A, a sessão desapareceu, o comércio deixou de ser acessível e o servidor recusou a renovação.

Em Chromium, dois perfis isolados acessaram a build local com a API HTTPS da prévia. Cada perfil exibiu somente o próprio comércio após recarga. Sair de A e recarregar preservou a sessão de B. Entrar como B no primeiro perfil não exibiu dados de A. A verificação da expiração real de B segue em andamento. A prova não cobre Google, envio de e-mail ou todas as permissões da 03-02.

**Revisão do #87.** Para reproduzir a chamada local da CLI sem acessar a prévia, usar `npm run test -- scripts/preview-access.test.js` em `frontend/`. O teste inicia o JavaScript do pacote pelo Node e substitui o binário de banco por um processo local. Os 12 testes do arquivo e a suíte completa de 54 testes passaram em Linux. A chamada real de leitura também passou. Execução nativa em Windows não verificada.
