# Wireframes visuais do produto

**Fase:** 3 · Produto web · **Situação:** em andamento (falta a revisão com outra pessoa) · **Precisa de:** nada · **Issue:** [#32](https://github.com/sinteselabs/Treinamento-Turma2/issues/32)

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
- [ ] Pedro ou Sofia revisa o fluxo com outra pessoa da equipe; divergências e decisões pendentes ficam registradas.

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

**Artefato:** canvas [Mesa10 — Telas](https://claude.ai/artifact/GCy2rHThF7mkXsHouSgczG), vinculado em `docs/wireframes.md`. É fonte editável e versão navegável ao mesmo tempo, aberto a quem tem o link. Já existia com as seis telas de computador; esta entrega o auditou e completou.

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
- **Automação:** corrigido o defeito das chaves; perfis dono, gerente com permissão de configurar (delegação, FR-11) e funcionário sem permissão.
- **Celular:** seis quadros de 360 px que importam as telas de computador e repassam os mesmos ajustes (NFR-03).
- **Notas:** acessibilidade por grupo de telas (ordem de foco e leitura, nomes de controles, mensagens com `role`), pendências marcadas "A decidir (não são regras)" e uma nota explicando o celular.
- **Equipe:** deixou de ser "bônus".

### Pressupostos e limites

- Nomes, textos, datas, tons e critérios são exemplos. As notas laranja listam o que ainda depende de decisão: método de login, logo, tons, critérios de seleção, condições de conclusão do onboarding, acesso de gerente e funcionário a Conexões, forma de convite, papel "Dono" para outra pessoa e permissões iniciais.
- O wireframe não prova integração real nem publicação no Facebook (D-001).
- Os quadros de 360 px reaproveitam as telas de computador; no modo Play, os links levam às telas de computador.

### Pendente

- Revisão dos fluxos por Pedro ou Sofia com outra pessoa da equipe, registrando divergências e decisões (último critério de conclusão).

## Como testar

Roteiro para a revisão com outra pessoa, no canvas, em 1280 px e 360 px:

1. UC-01, como dono: Equipe → escolher uma pessoa → ligar e desligar permissões → Salvar. Trocar o ajuste para gerente e confirmar a mensagem de acesso restrito.
2. UC-02: Avaliações com cada perfil; ligar "sem avaliações" e "falha do Facebook"; desligar "ver" e confirmar o acesso restrito.
3. UC-03: Automação como dono, gerente com permissão e funcionário sem permissão; confirmar o aviso de limite do Facebook e o histórico com estado não confirmado.
4. UC-04: em Avaliações, combinar escrever sem publicar, publicar sem escrever, e editar ou apagar sozinhos; confirmar que só aparecem os botões permitidos e que "não confirmada" nunca aparece como publicada.
5. Login (normal, carregando, erro), Onboarding (etapas 1 a 4 e conclusão bloqueada) e Conexões (conectado, não conectado, autorização vencida).
6. Conferir as notas de acessibilidade e de pendências de cada grupo.

Resultado observado em 2026-12-08 (Claude Code):

- A lógica das telas alteradas foi executada fora do canvas para cada perfil e combinação de permissões, sem erros, e os botões e avisos esperados foram calculados corretamente. O JSON dos ajustes e o JavaScript dos 14 quadros passaram na checagem de sintaxe.
- Conferido no navegador (canvas publicado, estado padrão de cada quadro): as seis telas de 360 px se reorganizam em coluna, com o menu no topo e a navegação rolável na horizontal. Corrigido em seguida: os quadros tinham altura fixa, o que deixava uma faixa branca abaixo de Login, Onboarding, Avaliações e Conexões e criava uma rolagem interna na Automação. Agora o fundo do quadro segue o tema, e as alturas foram ajustadas ao conteúdo (Login 860, Onboarding 1400, Avaliações 2200, Conexões 1320, Automação 2800 e Equipe 2000 px).
- Não verificado: os outros perfis, permissões e estados em 360 px, o tema claro e as telas de computador alteradas não foram abertos um a um. A revisão humana dos passos 1 a 6 ainda não foi feita.
