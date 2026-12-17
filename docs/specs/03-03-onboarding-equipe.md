# Telas de login, equipe e onboarding

**Fase:** 3 · Produto web · **Situação:** integrada (PRs #63, #68, #78 e #79; issue #10 fechada) · **Precisa de:** 03-00, 03-02, 02-01, 02-03 · **Issue:** [#10](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/10)

## O que faz

Fluxo de criação do comércio, entrada, equipe, conexão dos canais e escolha inicial da automação.

## O que não faz

Critérios internos da automação entram em 03-06.

## Concluída quando

- [x] Dono percorre cadastro, conexão e equipe pelo site. Conexão em modo simulado (D-008); a prova com Supabase hospedado depende do projeto de prévia.
- [x] Gerente/funcionário veem apenas ações concedidas.

## Testes

- Unidade: componentes e validação de formulário. Ponta a ponta: onboarding e acesso por papel.
- **Linhas do plano de testes:** T-014

## Como será construída

- **Abordagem e interface:** Reusar design system com correções de acessibilidade; o site chama as funções e o RLS do Supabase (D-010, 03-02). Navegação por endereço (`#/equipe`), sem biblioteca nova. Três entregas: (1) base e acesso; (2) equipe; (3) onboarding e conexões, sobre o contrato `list_channel_connections` combinado com 02-01/02-03. O onboarding termina com o cadastro do comércio; conexões e automação ficam como etapas retomáveis, e os critérios da automação são da 03-06.
- **Risco:** Telas podem parecer autorizadas apesar de falha no servidor; conferir resultado real.

## Onde no código

`frontend/src/` (`AppShell.tsx`, `access.ts`, `Invitations.tsx`, `TeamScreen.tsx`, `team.ts`, `ConnectionsScreen.tsx`, `connections.ts`, `AuthPanel.tsx`, `CommercePanel.tsx`) e `supabase/migrations/20261216230000_connect_simulated_channel.sql`.

## Origem

FR-01, FR-03, FR-13, NFR-01, NFR-07.

## Resultado da entrega

**Entrega 1 · base e acesso (parcial):** depois do login, convites pendentes aparecem primeiro e cada um é aceito ou recusado (`my_invitations`, `accept_invitation`, `decline_invitation`). Sem comércio, a pessoa pode cadastrar o seu mesmo tendo convites pendentes; quem participa de vários comércios escolhe qual ver. Com acesso, o menu mostra só as telas permitidas: dono vê todas; gerente e funcionário veem Avaliações com `view_reviews` e Automação com `configure_automation`; Equipe e Conexões são só do dono. Um endereço de tela não permitida cai na primeira permitida, e quem não tem nenhuma permissão recebe aviso. As telas ainda são marcadores das próximas entregas. O menu só esconde; quem garante cada ação é o servidor (RLS e funções da 03-02).

**Entrega 2 · equipe (parcial):** a tela Equipe, só do dono, lista gerentes e funcionários com papel e estado (ativo, convite pendente, desativado), mostra as seis permissões de cada pessoa como caixas separadas e salva cada mudança na hora com `set_member_permission`; desativar e reativar usam `set_member_enabled`. O formulário convida por nome, e-mail e papel (`invite_member`), avisando que o convite começa sem permissões. Cada ação é confirmada pelo servidor e a lista é relida. Diferença do wireframe: não há botão Salvar, porque cada permissão é salva separadamente pela função da 03-02.

**Entrega 3 · onboarding e conexões:** a tela Conexões, só do dono, mostra Google e Facebook pelo `list_channel_connections` (#65), com estados que não se confundem: "Conectado em modo simulado", "Conectado à conta real", "Não conectado", "Autorização expirada", "Conexão com erro". Em erro, identifica o canal e o motivo sem afirmar que avaliações foram sincronizadas. O dono conecta ou retoma um canal em modo simulado pela nova função `connect_simulated_channel` (D-008), que nunca troca uma conexão real e mantém o marco de ativação em chamadas repetidas. Os avisos dizem que só avaliações novas após a conexão entram e que, no modo simulado, nada é publicado nos canais (critério de interface vindo de 02-05/02-06). Enquanto algum canal não está conectado, o dono vê "Primeiros passos" retomáveis em todas as telas; a escolha da automação fica com a 03-06.

## Como testar

`npm run test`, `npm run typecheck`, `npm run lint` e `npm run build` em `frontend/`. Resultado em 2026-12-16 (entrega 1): passaram; 10 testes, 7 novos em `src/access.test.jsx` (leitura dos vínculos ativos, telas por papel e permissão, endereço não permitido, menu, convites e mensagens de erro). Entrega 2: 24 testes, 10 novos em `src/team.test.jsx` (seis permissões com nome acessível, dono sem controles, estados vazio, convite e desativado, leitura da equipe só do comércio escolhido e mensagens de erro) e 1 em `src/access.test.jsx` (convite reativado com o mesmo ID volta a aparecer depois de uma recarga confirmada sem ele, sugestão da revisão do PR #63, `stillAnswered`); typecheck, lint e build passaram. Revisão do PR #68: cada ação da equipe fica travada até a releitura chegar, a mudança confirmada aparece antes disso e as permissões e os botões ficam visivelmente bloqueados (`aria-disabled`, sem perder o foco); exceção na chamada ou na releitura libera a trava; um convite digitado durante o envio do anterior não é apagado (`runTeamAction`, `afterInvite`, testados com promessas controladas). Revisão do PR #63: o comércio exibido fica selecionado nas recargas e um convite respondido não pode ser respondido de novo; as regras (`keepSelection`, `withoutAnswered`, `isFinalAnswer`) têm teste, mas a ordem de atualização da tela e a trava contra clique duplo não são verificadas automaticamente, porque o projeto não tem teste de componente com DOM. Não verificado: o fluxo no navegador contra Supabase real, que depende do projeto de prévia, e teste ponta a ponta.

Entrega 3: 33 testes no site, 9 novos em `src/connections.test.jsx` (estados e ações por modo, erro sem afirmar sincronização, contrato das duas funções, tela com avisos e bloqueio durante a ação, primeiros passos); typecheck, lint e build passaram. `supabase/tests/channel_connections.sql` ganhou um bloco para `connect_simulated_channel` (criação, repetição sem mover o marco, retomada após expirar e após desconectar, canal inválido, gerente, outro comércio, dono desativado e conexão real preservada); migrações e testes SQL passaram em PostgreSQL 17 local. A função e seus testes vêm no PR separado da conexão simulada, que deve entrar antes da tela. Revisão do PR #79: a trava e o estado da conexão ficam no `Workspace`, por comércio, então sair e voltar da tela não gera segunda escrita; se a releitura falhar depois de conectar, a tela mostra o estado confirmado, não oferece conectar de novo e pede "Consultar de novo" (`connectChannel`, `withConnected`, testados com promessas controladas). Se a gravação e a releitura falharem, a tela não diz que salvou; uma releitura boa limpa o aviso, uma consulta antiga nunca sobrescreve a lista lida depois de conectar, e o foco vai para a mensagem de resultado (`connectionIO`). Prévia local com dados fictícios: conectar o Google atualizou o estado e os primeiros passos. Não verificado: Supabase hospedado e navegador contra o servidor real.

## Complemento de UX · 17/12/2026

A navegação móvel usa a barra inferior. Um canal permite avançar e a configuração de respostas pode ser adiada. O dono pode revisar sugestões de permissões antes do convite. [Testes, resultados e riscos da entrega](../../.blueprint/journal/sessions/2026-12-17-ux-mesa10.md).
