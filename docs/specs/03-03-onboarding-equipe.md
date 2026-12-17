# Telas de login, equipe e onboarding

**Fase:** 3 · Produto web · **Situação:** em implementação (entregas 1 e 2 de 3: base e acesso; equipe) · **Precisa de:** 03-00, 03-02, 02-01, 02-03 · **Issue:** [#10](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/10)

## O que faz

Fluxo de criação do comércio, entrada, equipe, conexão dos canais e escolha inicial da automação.

## O que não faz

Critérios internos da automação entram em 03-06.

## Concluída quando

- [ ] Dono percorre cadastro, conexão e equipe pelo site.
- [ ] Gerente/funcionário veem apenas ações concedidas.

## Testes

- Unidade: componentes e validação de formulário. Ponta a ponta: onboarding e acesso por papel.
- **Linhas do plano de testes:** T-014

## Como será construída

- **Abordagem e interface:** Reusar design system com correções de acessibilidade; o site chama as funções e o RLS do Supabase (D-010, 03-02). Navegação por endereço (`#/equipe`), sem biblioteca nova. Três entregas: (1) base e acesso; (2) equipe; (3) onboarding e conexões, sobre o contrato `list_channel_connections` combinado com 02-01/02-03. O onboarding termina com o cadastro do comércio; conexões e automação ficam como etapas retomáveis, e os critérios da automação são da 03-06.
- **Risco:** Telas podem parecer autorizadas apesar de falha no servidor; conferir resultado real.

## Onde no código

`frontend/src/` (`AppShell.tsx`, `access.ts`, `Invitations.tsx`, `TeamScreen.tsx`, `team.ts`, `AuthPanel.tsx`, `CommercePanel.tsx`).

## Origem

FR-01, FR-03, FR-13, NFR-01, NFR-07.

## Resultado da entrega

**Entrega 1 · base e acesso (parcial):** depois do login, convites pendentes aparecem primeiro e cada um é aceito ou recusado (`my_invitations`, `accept_invitation`, `decline_invitation`). Sem comércio, a pessoa pode cadastrar o seu mesmo tendo convites pendentes; quem participa de vários comércios escolhe qual ver. Com acesso, o menu mostra só as telas permitidas: dono vê todas; gerente e funcionário veem Avaliações com `view_reviews` e Automação com `configure_automation`; Equipe e Conexões são só do dono. Um endereço de tela não permitida cai na primeira permitida, e quem não tem nenhuma permissão recebe aviso. As telas ainda são marcadores das próximas entregas. O menu só esconde; quem garante cada ação é o servidor (RLS e funções da 03-02).

**Entrega 2 · equipe (parcial):** a tela Equipe, só do dono, lista gerentes e funcionários com papel e estado (ativo, convite pendente, desativado), mostra as seis permissões de cada pessoa como caixas separadas e salva cada mudança na hora com `set_member_permission`; desativar e reativar usam `set_member_enabled`. O formulário convida por nome, e-mail e papel (`invite_member`), avisando que o convite começa sem permissões. Cada ação é confirmada pelo servidor e a lista é relida. Diferença do wireframe: não há botão Salvar, porque cada permissão é salva separadamente pela função da 03-02.

## Como testar

`npm run test`, `npm run typecheck`, `npm run lint` e `npm run build` em `frontend/`. Resultado em 2026-12-16 (entrega 1): passaram; 10 testes, 7 novos em `src/access.test.jsx` (leitura dos vínculos ativos, telas por papel e permissão, endereço não permitido, menu, convites e mensagens de erro). Entrega 2: 24 testes, 10 novos em `src/team.test.jsx` (seis permissões com nome acessível, dono sem controles, estados vazio, convite e desativado, leitura da equipe só do comércio escolhido e mensagens de erro) e 1 em `src/access.test.jsx` (convite reativado com o mesmo ID volta a aparecer depois de uma recarga confirmada sem ele, sugestão da revisão do PR #63, `stillAnswered`); typecheck, lint e build passaram. Revisão do PR #68: cada ação da equipe fica travada até a releitura chegar, a mudança confirmada aparece antes disso e as permissões e os botões ficam visivelmente bloqueados (`aria-disabled`, sem perder o foco); exceção na chamada ou na releitura libera a trava; um convite digitado durante o envio do anterior não é apagado (`runTeamAction`, `afterInvite`, testados com promessas controladas). Revisão do PR #63: o comércio exibido fica selecionado nas recargas e um convite respondido não pode ser respondido de novo; as regras (`keepSelection`, `withoutAnswered`, `isFinalAnswer`) têm teste, mas a ordem de atualização da tela e a trava contra clique duplo não são verificadas automaticamente, porque o projeto não tem teste de componente com DOM. Não verificado: o fluxo no navegador contra Supabase real, que depende do projeto de prévia, e teste ponta a ponta.
