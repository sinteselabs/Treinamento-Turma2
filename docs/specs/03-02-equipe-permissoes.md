# Convites e permissões independentes

**Fase:** 3 · Produto web · **Situação:** integrada (issue #9 fechada) · **Precisa de:** 03-01 · **Issue:** [#9](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/9)

## O que faz

Dono cadastra equipe e concede/revoga seis permissões aplicadas pelo servidor.

## O que não faz

Telas de equipe entram em 03-03.

## Concluída quando

- [x] Só dono altera permissões do próprio comércio.
- [x] Chamada direta sem permissão falha.
- [x] Nova conta começa sem concessões até decisão diversa.

Os três foram comprovados em PostgreSQL descartável; a prova no Supabase hospedado depende da prévia de 03-01.

## Testes

- Integração SQL: matriz das seis ações, acesso cruzado, convite, desativação e auditoria em `supabase/tests/team_permissions.sql`. Ponta a ponta: concessão/revogação pela tela em 03-03.
- **Linhas do plano de testes:** T-012, T-029

## Como será construída

- **Abordagem e interface:** funções PostgreSQL chamadas por RPC (D-010): `invite_member`, `my_invitations`, `accept_invitation`, `decline_invitation`, `set_member_permission` e `set_member_enabled`. Só o dono ativo do comércio as executa; o navegador continua sem escrita direta nas tabelas. Cada mudança de acesso é auditada em `private.member_access_events`.
- **Risco:** Nova rota pode ignorar permissão; revisar matriz em CI.

## Onde no código

`supabase/migrations/20261214220000_team_permissions.sql`, `supabase/tests/team_permissions.sql`.

## Origem

FR-03, FR-04, FR-12, UC-01.

## Resultado da entrega

- O dono convida gerente ou funcionário por nome e e-mail. O convite nasce com as seis permissões desligadas e não envia e-mail: a pessoa cria a conta no Mesa10 com o mesmo endereço e confirma o e-mail; `my_invitations` lista os convites pendentes e cada um é aceito (`accept_invitation`) ou recusado (`decline_invitation`) separadamente. Repetir o aceite devolve o mesmo comércio; convite recusado, cancelado ou de outra pessoa falha com `42501`.
- Só o dono ativo lê a equipe (nomes, e-mails e permissões). Um integrante ativo lê apenas a própria linha, mesmo com as seis permissões. Essa regra substitui as políticas de leitura de `members` e `member_permissions` da 01-08.
- O dono concede ou retira cada permissão separadamente. Repetir o mesmo valor não muda nada nem gera evento.
- Desativar retira o acesso na hora e guarda as concessões; reativar devolve o acesso, ou o convite, se a pessoa ainda não entrou.
- Gerente, funcionário, dono desativado e dono de outro comércio recebem o mesmo erro `42501`, sem revelar se o integrante existe. As permissões do dono não podem ser alteradas.
- A auditoria guarda quem mudou, quem foi afetado, a ação e a permissão, sem nome nem e-mail. Ela não é lida pelo navegador; retenção fica para 04-03.
- **Limites:** sem tela (03-03) e sem envio de convite por e-mail (SMTP pendente). O e-mail de convite usa o endereço atual da conta, então uma troca de e-mail no Auth não move vínculos antigos. Não testado no Supabase hospedado.

## Como testar

`supabase/tests/run-local.ps1` (ou o job `PostgreSQL` do CI) aplica as migrações e roda `team_permissions.sql`. Resultado observado em 2026-12-14: passou em PostgreSQL 17 e 18 em contêiner descartável, sozinho e junto com a migração do PR #59. O fixture `bootstrap.sql` passou a imitar os privilégios padrão do schema `public` no Supabase hospedado, para que um `revoke` esquecido falhe também no CI. Testes de mutação locais (20 alterações na migração) foram detectados, exceto um equivalente: `granted_by_member_id` é sempre o dono, porque cada comércio tem um só. Uma revisão independente com fuzz (70 sementes × 300 operações), injeção em `p_permission` e duas sessões concorrentes não encontrou acesso indevido.

Em 2026-12-16, após o rebase sobre a main com o #59 e as mudanças da revisão: passou em PostgreSQL 17 e 18; 11 mutações das partes novas (aceite, recusa, listagem e leitura da equipe) foram detectadas, exceto uma equivalente, porque o índice único do banco já recusa o vínculo duplicado.

**Decidido em 2026-12-16 (Pedro, a partir da revisão da Sofia no PR #60):** aceite e recusa por convite, em vez de aceite em lote; e equipe visível só ao dono até a equipe criar uma regra ou permissão própria para ver a equipe, porque nome e e-mail são dados pessoais e nenhuma das seis permissões cobre esse acesso.

## Complemento de UX · 17/12/2026

invite_with_permissions agrupa o convite e as concessões explícitas na mesma transação. Sem seleção, o convite mantém todas as permissões desligadas. [Testes, resultados e riscos da entrega](../../.blueprint/journal/sessions/2026-12-17-ux-mesa10.md).
