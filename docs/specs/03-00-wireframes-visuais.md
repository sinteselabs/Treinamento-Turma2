# Wireframes visuais do produto

**Fase:** 3 · Produto web · **Situação:** em revisão no PR #36 (revisão em dupla feita em 2026-12-13; falta a confirmação da Sofia no PR sobre o acesso ao Figma) · **Precisa de:** nada · **Issue:** [#32](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/32)

## O que faz

Transforma `docs/wireframes.md` em wireframes visuais revisáveis para as seis telas da primeira versão: login, onboarding, avaliações e respostas, equipe e permissões, conexões e automação. Mostra a navegação em celular (a partir de 360 px) e computador.

## O que não faz

Não implementa frontend, API, automação nem identidade final. Logo Mesa10, método de autenticação, critérios de seleção e opções de tom ainda dependem de definição; marcar essas lacunas sem inventar regras.

## Concluída quando

- [x] Fonte editável e versão visual fácil de consultar estão vinculadas em `docs/wireframes.md` ou versionadas no repositório, acessíveis à equipe.
- [x] As seis telas, transições e versões para celular e computador correspondem a `docs/wireframes.md` e `docs/use-cases.md`.
- [x] Estados vazios, carregamento, falha, conexão pendente, publicação não confirmada e ausência de permissão aparecem onde aplicáveis, com texto em pt-BR.
- [x] As seis permissões independentes e a distinção entre dono, gerente e funcionário ficam claras nas ações e na navegação.
- [x] Foco, ordem de leitura, nomes de controles e adaptação a 360 px estão anotados para orientar a implementação.
- [x] Pedro ou Sofia revisa o fluxo com outra pessoa da equipe; divergências e decisões pendentes ficam registradas. (Pedro e Sofia, 2026-12-13; ver "Como testar".)

## Testes

- Revisão manual: percorrer UC-01 a UC-04 como dono, gerente e funcionário; conferir telas, estados, navegação e permissões contra `docs/requirements.md`.
- Revisão visual em 360 px e desktop e inspeção das anotações de teclado, foco e leitura. Isto prepara T-014, T-015 e T-016, mas não comprova o site implementado.
- **Linhas do plano de testes:** T-014, T-015 e T-016 (preparação; execução final nas tarefas de implementação/validação).

## Como será construída

- **Abordagem e interface:** partir de `docs/wireframes.md`, `docs/design.md`, `docs/design-system/` e `docs/use-cases.md`; organizar quadros por tela, largura e estado, com transições e pendências. Indicar a marca Mesa10 como provisória.
- **Risco:** o desenho pode aparentar especificar regra aberta ou publicação confirmada sem confirmação externa. Marcar hipóteses e estados explicitamente; wireframe não prova integração real (D-001).

## Onde no código

`docs/wireframes.md`, `docs/design.md`, `docs/design-system/` e artefato visual vinculado ou versionado em `docs/`. Nenhum código de aplicação é necessário.

## Origem

FR-03, FR-04, FR-05, FR-10, FR-11, FR-13, UC-01 a UC-04, NFR-01, NFR-02, NFR-03, NFR-07, D-001.

## Resultado da entrega

**Artefato:** canvas [Mesa10 — Telas](https://claude.ai/artifact/GCy2rHThF7mkXsHouSgczG), vinculado em `docs/wireframes.md`, é a referência interativa, com os ajustes de perfil, permissões e estados e o modo Play. A fonte editável pela equipe é o arquivo Figma [Mesa10 — Telas (wireframes)](https://www.figma.com/design/fMt8pRvBAawdMQv2ijp7v0), com as 12 telas no estado padrão (página "Telas") e os estados-chave e as notas em imagem (página "Estados e notas"), compartilhado com permissão de edição; ele também pode ser lido e editado por IA pelo servidor MCP do Figma (por exemplo no Codex), sujeito à cota mensal do plano gratuito (ver Pendente). A cópia dos arquivos do canvas no repositório foi descartada porque somava cerca de 1.400 linhas geradas, impossíveis de revisar e acima do limite de entrega do `AGENTS.md`. O canvas já existia com as seis telas de computador; esta entrega o auditou e completou.

### Auditoria inicial (antes desta entrega)

| Critério | Situação encontrada |
|---|---|
| Seis telas em computador | Presentes, interativas, com design system da Síntese Labs e pt-BR. |
| Celular a partir de 360 px | Nenhum quadro; o CSS comum já reorganizava o layout abaixo de 900 px. |
| Dono, gerente e funcionário | Avaliações só tinha dono e funcionário, e o funcionário não fazia nada; Automação tinha dono e "sem permissão"; Equipe tinha dono e gerente. |
| Seis permissões independentes | Só na tela Equipe; Avaliações tratava tudo como um bloco. |
| Estados | Vazio, erro, carregamento, conexão pendente, publicação não confirmada e bloqueio pelas verificações presentes. |
| Publicação incerta | Já não aparecia como confirmada. |
| Anotações de foco e leitura | Ausentes no canvas (o código já usava rótulos, `aria-*` e `role` adequados). |
| Pontos em aberto | Login com senha, tons, critérios de seleção, condição de conclusão do onboarding e logo apareciam como se fossem decididos. |
| Equipe | Marcada como "bônus", embora seja uma das seis telas obrigatórias. |
| Defeito | Em Automação, os avisos "sem permissão" e "Facebook não confirmado" usavam `{ }` com chaves simples e não respondiam ao perfil. |

### Mudanças no canvas

- **Avaliações:** perfil dono, gerente ou funcionário, e ajustes separados para ver, escrever, publicar, editar e apagar (FR-03, FR-04). Cada botão depende da sua permissão; sem "ver", a tela mostra acesso restrito; o aviso diz o que falta.
- **Automação:** corrigido o defeito das chaves. Perfil dono, gerente ou funcionário, e o ajuste "Configurar respostas automáticas" para gerente e funcionário (FR-03, FR-11). O dono sempre configura. Gerente e funcionário configuram só com a permissão, e então veem um aviso de acesso liberado pelo dono; sem ela, os controles ficam desativados e o aviso de bloqueio aparece.
- **Celular:** seis quadros de 360 px que importam as telas de computador e repassam os mesmos ajustes (NFR-03). Cada um envia `sufixo="360"`, e os links da tela importada passam a levar aos quadros de 360 px; sem o sufixo, os quadros de computador continuam ligados entre si.
- **Notas:** acessibilidade por grupo de telas (ordem de foco e leitura, nomes de controles, mensagens com `role`), pendências marcadas "A decidir (não são regras)" e uma nota explicando o celular.
- **Equipe:** deixou de ser "bônus".

### Pressupostos e limites

- Nomes, textos, datas, tons e critérios são exemplos. As notas laranja listam o que ainda depende de decisão: método de login, logo, tons, critérios de seleção, condições de conclusão do onboarding, acesso de gerente e funcionário a Conexões, forma de convite, papel "Dono" para outra pessoa e permissões iniciais.
- O wireframe não prova integração real nem publicação no Facebook (D-001).

### Mudanças após a revisão do PR #36

| Ponto da revisão | O que mudou |
|---|---|
| [P1] Jornadas em 360 px no modo Play | As telas recebem o parâmetro `sufixo`. Os quadros de 360 px enviam `sufixo="360"`, e todos os links (menu, marca, "Entrar", "Concluir", "Voltar para avaliações", "Ver conexões", "Retomar conexão") apontam para `X360.dc.html`. A nota a4 do canvas foi corrigida. |
| [P1] Delegação da Automação | O perfil passou a ser dono, gerente ou funcionário, mais o ajuste "Configurar respostas automáticas", repassado também pelo quadro de 360 px. Os valores antigos do perfil continuam aceitos. |
| [P2] Fonte editável | As 12 telas foram levadas para um arquivo Figma, compartilhado com permissão de edição para a equipe (a revisão aceita essa forma). Em 2026-12-12 a Sofia informou ao Pedro que consegue abrir e editar o arquivo; falta o registro dela no PR. Os estados-chave e as notas foram levados como imagens (ver abaixo). O canvas fica como referência interativa. A exportação dos arquivos do canvas não foi versionada: seriam cerca de 1.400 linhas geradas. |

### Pendente

- A Sofia registrar no PR #36 que consegue abrir e editar o arquivo Figma (pedido da revisão dela de 2026-12-13).
- No Figma, os estados-chave e as notas estão como imagens, não como camadas editáveis: a cota do plano gratuito do Figma (20 chamadas por mês ao servidor MCP) acabou durante a importação. A importação editável pode ser feita quando a cota voltar. Os demais estados continuam só no canvas.

### Ajustes após a revisão independente (2026-12-12)

| Achado | O que mudou |
|---|---|
| Estados e notas só no canvas privado | 12 estados-chave e o quadro de notas foram gerados como imagens para a página "Estados e notas" do Figma: login com erro e carregando; onboarding na etapa 2; avaliações com funcionário só com "ver", sem permissão de ver, sem avaliações e com falha no Facebook; conexões com erro; automação com gerente com permissão e funcionário sem permissão; equipe vista por funcionário e só com o dono. O roteiro passou a dizer o que se confere no Figma e o que depende do Pedro no canvas. |
| Detalhes do canvas | Versão `1797127695-6ed6`: a tela Equipe ganhou o perfil "funcionário" (mesma tela de acesso restrito do gerente), e o aviso de bloqueio da Automação ganhou `role="note"`, como o aviso de acesso liberado. |
| Registro | Contagem corrigida para 12 quadros, versões do canvas registradas e diários atualizados. |

## Como testar

Roteiro para a revisão com outra pessoa, em 1280 px e 360 px. No Figma estão as telas no estado padrão (1280 px e 360 px) e os estados-chave (só em 1280 px), que servem de apoio aos passos 2, 3 e 5. Os passos dependem dos ajustes ou do modo Play do canvas, que é privado: neles o Pedro conduz, compartilhando a tela.

1. UC-01, como dono: Equipe → escolher uma pessoa → ligar e desligar permissões → Salvar. Trocar o ajuste para gerente e confirmar a mensagem de acesso restrito.
2. UC-02: Avaliações com cada perfil; ligar "sem avaliações" e "falha do Facebook"; desligar "ver" e confirmar o acesso restrito.
3. UC-03: Automação com o perfil e o ajuste "Configurar respostas automáticas" em cada combinação, nos quadros de 1280 px e de 360 px:
   - dono (o ajuste não tem efeito): controles ativos, item Equipe no menu;
   - gerente com a permissão: controles ativos e aviso "O dono liberou para você configurar a automação";
   - gerente sem a permissão: controles desativados e aviso de falta de permissão;
   - funcionário com a permissão: controles ativos e aviso de acesso liberado;
   - funcionário sem a permissão: controles desativados e aviso de falta de permissão.

   Confirmar também o aviso de limite do Facebook e o histórico com estado não confirmado.
4. UC-04: em Avaliações, combinar escrever sem publicar, publicar sem escrever, e editar ou apagar sozinhos; confirmar que só aparecem os botões permitidos e que "não confirmada" nunca aparece como publicada.
5. Login (normal, carregando, erro), Onboarding (etapas 1 a 4 e conclusão bloqueada) e Conexões (conectado, não conectado, autorização vencida).
6. Conferir as notas de acessibilidade e de pendências de cada grupo.
7. Modo Play em 360 px: começar em "Login · celular" e seguir Entrar → Onboarding (etapas 1 a 4) → Concluir → Avaliações → cada item do menu → marca Mesa10 → "Voltar para avaliações". O título no topo deve terminar em "· celular" em todas as telas. Repetir a partir de "Login" em 1280 px; o título não deve ter "· celular".

Resultado observado em 2026-12-08 (Claude Code):

- A lógica das telas alteradas foi executada fora do canvas para cada perfil e combinação de permissões, sem erros, e os botões e avisos esperados foram calculados corretamente. O JSON dos ajustes e o JavaScript dos 12 quadros passaram na checagem de sintaxe.
- Conferido no navegador (canvas publicado, estado padrão de cada quadro): as seis telas de 360 px se reorganizam em coluna, com o menu no topo e a navegação rolável na horizontal. Corrigido em seguida: os quadros tinham altura fixa, o que deixava uma faixa branca abaixo de Login, Onboarding, Avaliações e Conexões e criava uma rolagem interna na Automação. Agora o fundo do quadro segue o tema, e as alturas foram ajustadas ao conteúdo (Login 860, Onboarding 1400, Avaliações 2200, Conexões 1320, Automação 2800 e Equipe 2000 px).
- Não verificado: os outros perfis, permissões e estados em 360 px, o tema claro e as telas de computador alteradas não foram abertos um a um. A revisão humana dos passos 1 a 6 ainda não foi feita.

Resultado observado em 2026-12-08, depois da revisão do PR #36 (Claude Code; canvas na versão `1796778078-a407`). O canvas foi republicado depois em `1797125027-214d` (2026-12-12, sem registro do que mudou; o código conferido na revisão independente corresponde ao descrito aqui) e em `1797127695-6ed6` (2026-12-12, ajustes da tabela acima):

- **Modo Play em 360 px (navegador embutido, viewport de 400 e 800 px de largura, quadro de 360 px):** Login → Entrar → Onboarding (etapas 1 a 4, com Google conectado e critério escolhido) → Concluir → Avaliações → Conexões → Respostas automáticas → Equipe → Avaliações → Respostas automáticas → marca Mesa10 → Avaliações → Conexões → "Voltar para avaliações" → Avaliações. Em todas as transições o título do topo terminou em "· celular" e o quadro manteve 360 px.
- **Modo Play em 1280 px (viewport de 1280 px):** Login → Entrar → Onboarding; Avaliações → Respostas automáticas → Equipe → Conexões → Avaliações. Todas ficaram nos quadros de computador.
- **Lógica, fora do canvas (Node):** todos os 12 quadros carregam; cada valor usado nas telas existe; nenhum link fixo para `.dc.html` sobrou; com `sufixo="360"` todos os links apontam para quadros de 360 px existentes, e sem ele para os de computador. Na Automação, as nove combinações (três perfis × permissão ligada, desligada ou ausente) dão: dono sempre com acesso; gerente e funcionário com acesso só com a permissão; aviso de bloqueio e aviso de acesso liberado nunca juntos. Os valores antigos do perfil (`gerente_com_permissao`, `funcionario_sem_permissao`) continuam dando o mesmo resultado. O mesmo verificador acusou 46 falhas na versão anterior, como esperado.
- **Não verificado:** as combinações de perfil e permissão da Automação não foram vistas na tela. O navegador embutido não tinha login no claude.ai, e o painel de ajustes não aparece para quem não entrou; só o estado padrão (dono) foi visto, em 360 px e 1280 px. Os links "Ver conexões", "Retomar conexão" e o "Voltar para avaliações" da Equipe aparecem só com ajustes e foram conferidos apenas pela lógica. Tema claro não foi aberto. A revisão em dupla dos passos 1 a 7 ainda não foi feita.

Resultado observado em 2026-12-13, na revisão em dupla (Pedro e Sofia, em chamada, com o Pedro conduzindo o canvas na versão `1797127695-6ed6` e o arquivo Figma aberto):

- Os passos 1 a 7 do roteiro foram percorridos juntos, em 1280 px e em 360 px, incluindo os ajustes de perfil e permissão e o modo Play. Isso cobre o que a verificação de 2026-12-08 deixou como não verificado na tela: as combinações de perfil e permissão da Automação e os links que só aparecem com ajustes.
- Divergências: nenhuma apontada na chamada. Decisões pendentes: continuam as das notas laranja (ver "Pressupostos e limites"); nenhuma foi tomada na revisão.
- Registro feito a partir do relato do Pedro. A confirmação da Sofia sobre o acesso de edição ao Figma fica no PR #36.
