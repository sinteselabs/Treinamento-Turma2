---
blueprint_state: 1
project: Mesa10
starting_point: start
document_language: pt-BR
developers: 4
documents_at: docs/
tasks_at: docs/plan.md
memory: journal
observability: journal
updated: 2026-12-16T21:10:00Z
updated_by: Claude Code
---

# Project state

## Project kind

| Fact | Value | Known how |
|---|---|---|
| has-screens | yes | said |
| stores-data | yes | deduced |
| holds-personal-data | yes | deduced |
| used-by-command-or-code | no | deduced |
| calls-a-model | yes | said |

Deduced: site para comerciantes, com dados de avaliações, empresas e usuários e sugestões de resposta geradas por IA.

## Criteria the person declared

- Documentos em português.
- Desenvolvimento em equipe, com quatro integrantes e frentes definidas.
- A equipe tem quatro integrantes: Sofia (full stack), Pedro (full stack), Lucas (DevOps e dados) e Calderón (full stack e IA). Os três full stack têm maior inclinação para backend.
- Primeira versão acessada somente por site.
- Propor a Erick uma primeira versão focada em avaliações e respostas, sem estoque nem controle de jornadas.
- Documento de descoberta indica minimizar custos e priorizar plano gratuito; ainda precisa de acordo com Erick.
- Documento de descoberta indica que Erick manterá o produto após a entrega.
- Não há prazo fechado para a primeira entrega.
- Gastar o mínimo possível para operar o site e eventual IA; nenhum teto mensal foi fixado.
- Não reduzir a segurança de senhas para caber no limite de CPU do plano gratuito.
- A pessoa escolheu substituir o backend Python/FastAPI e o D1 pelo conjunto Supabase Auth/PostgreSQL/Edge Functions/Cron/Queues, mantendo o site React/TypeScript em Cloudflare Pages (D-010).
- A primeira versão deve reunir avaliações reais de Google e Facebook e gerar sugestões de resposta com IA.
- Erick autorizou substituir a prova externa da primeira entrega por demonstração automática com avaliações sintéticas nos dois canais (D-008); publicações simuladas devem ser identificadas.
- A equipe quer gerar e publicar respostas automaticamente, sem revisão prévia, com travas antes do envio.
- Quem tem permissão de publicar envia diretamente; o dono pode editar e apagar respostas e delegar essas permissões.
- O dono escolhe na configuração inicial quais avaliações entram na publicação automática e pode delegar esse controle.
- A primeira versão recebe apenas avaliações novas após a conexão; a equipe é cadastrada no próprio site, sem importação; número de carteirinha fica fora.
- As telas previstas incluem login, avaliações e respostas, equipe e permissões, conexão com Google e Facebook, configuração da automação e onboarding.
- A interface usa o design system da Síntese Labs anexado em docs/design-system/; a logo própria Mesa10 foi aprovada em 2026-12-16 e está descrita em docs/design.md.
- Respostas automáticas terão validações e travas antes do envio, com tentativas limitadas e alternativa de modelo quando necessário; se nenhuma resposta passar, a avaliação fica pendente sem publicação (dedução comunicada, sujeita a correção).
- Sem empresa piloto ou Perfil da Empresa elegível, Erick aceitou avaliações sintéticas na primeira entrega (D-008); a integração real segue como trabalho futuro não comprovado.
- A equipe usa Python no backend e React com TypeScript no frontend.
- A pessoa escolheu FastAPI para o backend. React com TypeScript permanece no frontend; Vite é a ferramenta simples de build deduzida, reversível antes da implementação.
- O início será um piloto sem volume conhecido de comércios ou avaliações; a arquitetura deve permitir expansão para todo o Brasil.
- A pessoa escolheu Cloudflare para a hospedagem do piloto (D-003); banco de dados e plano de cobrança ainda não foram escolhidos.
- Para o piloto, a pessoa pediu comparação das melhores opções gratuitas e preparação explícita para escala nacional antes de escolher banco, IA e plano de cobrança.
- A pessoa aprovou o conjunto gratuito Cloudflare Pages, Python Workers, D1, Queues e Workers AI para o piloto, com expansão medida e decisão futura antes de qualquer plano pago (D-005).
- A pessoa quer guardar avaliações, respostas e dados de autor por aproximadamente três anos, para reconhecer avaliações repetidas do mesmo autor quando o canal fornecer identificação confiável.
- Para a IA, enviar texto da avaliação e nota após retirar nome e identificador do autor e mascarar dados pessoais no texto. Dados locais podem ser excluídos quando o estabelecimento encerrar a conta (D-004).

## Steps

| Step | Situation | Main questions |
|---|---|---|
| system-description | closed | 4 of 4 |
| requirements | closed | 3 of 3 |
| modeling | closed | 4 of 4 |
| architecture | closed | 4 of 4 |
| plan | closed | 3 of 3 |

## Documents

| Document | Situation | Where |
|---|---|---|
| system-description | ready | docs/system-description.md |
| requirements | ready | docs/requirements.md |
| research | ready | docs/research.md |
| architecture | ready | docs/architecture.md |
| decisions | ready | docs/decisions.md |
| plan | ready | docs/plan.md |
| use-cases | ready | docs/use-cases.md |
| data-model | ready | docs/data-model.md |
| data-classification | ready | docs/data-classification.md |
| wireframes | ready | docs/wireframes.md |
| design | ready | docs/design.md |
| ai-features | ready | docs/ai-features.md |
| test-plan | ready | docs/test-plan.md |
| playbook-aplicacao-web | ready | docs/playbooks/aplicacao-web.md |
| playbook-ia-cloudflare | ready | docs/playbooks/ia-cloudflare.md |
| code-roadmap | ready | docs/code-roadmap.md |

## Main questions

### system-description

- [x] Qual problema o sistema resolve e para quem?
- [x] O que a pessoa quer alcançar com ele?
- [x] Como chega às pessoas que o usam?
- [x] O que fica fora da primeira versão?

### requirements

- [x] O que cada tipo de usuário deve poder fazer e o que só alguns podem ver ou fazer?
- [x] Quais limites restringem o projeto?
- [x] Como saber que funcionou?

### modeling

- [x] Quais jornadas não podem falhar?
- [x] Quais dados são guardados, se são pessoais e se há dados existentes a importar?
- [x] Quais são as telas principais e existe identidade visual?
- [x] O que a IA faz e o que acontece quando ela erra?

### architecture

- [x] Qual stack será usada?
- [x] Onde o site será hospedado?
- [x] Como os dados pessoais serão tratados?
- [x] Quais escolhas geram custo e como serão controladas?

### plan

- [x] O que vem primeiro?
- [x] Como o trabalho será testado e publicado?
- [x] Quem faz o quê na equipe?

## Refinement questions left for later

- [ ] requirements: confirmar com Erick a prioridade e os critérios de aceitação indicados com asterisco na descoberta, para fixar os requisitos.
- [x] plan: quantidade, papéis e divisão das duas frentes definidos.

## Answers

### system-description · Descoberta e primeira versão

- O documento de descoberta descreve comerciantes pequenos e médios que acompanham avaliações de forma manual e esporádica; o objetivo proposto é facilitar a gestão de reputação e o fluxo de respostas.
- A pessoa confirmou documentos em português, desenvolvimento com sua equipe e acesso à primeira versão somente por site.
- A pessoa quer propor a Erick um MVP focado em avaliações e respostas, deixando estoque e controle de jornadas de fora. A aprovação de Erick ainda não foi informada.

### requirements · Acesso da equipe

- Somente o dono do estabelecimento convida pessoas e administra as permissões de gerentes e funcionários.
- O dono pode liberar separadamente para gerentes e funcionários as permissões de ver avaliações, escrever respostas e publicar respostas. A publicação efetiva ainda depende da viabilidade da integração.

### requirements · Prazo e custo

- A pessoa informou que não há prazo fechado.
- A orientação é gastar o mínimo possível; não foi fixado um teto mensal para o site ou a IA.

### requirements · Critérios de entrega propostos

- A pessoa quer avaliações reais de Google e Facebook na primeira versão.
- Sugestões de resposta com IA são obrigatórias na primeira versão.
- Publicar a resposta pelo site é preferível, mas a viabilidade depende de validação das integrações.

### modeling · Resposta e publicação

- A proposta é que a IA gere e publique respostas automaticamente sem revisão humana prévia, se a plataforma de origem permitir.
- Usuário com permissão de publicar não precisa de aprovação do dono para enviar.
- O dono pode editar e apagar respostas e delegar, separadamente, essas permissões a gerentes e funcionários.
- O dono escolhe na configuração inicial quais avaliações recebem resposta automática e pode conceder a outra pessoa a permissão de controlar essa configuração.

### modeling · Dados de avaliações e equipe

- Para a primeira versão, só entram avaliações novas a partir da conexão com Google e Facebook; não haverá importação das antigas.
- Gerentes e funcionários serão cadastrados diretamente no site; não haverá importação de planilha ou sistema anterior.
- O número de carteirinha opcional citado na descoberta não é necessário na primeira versão.
- A descoberta lista nome e e-mail da equipe e comentários de clientes que podem identificar pessoas; o tratamento inicial foi decidido em D-004.

### modeling · Telas e identidade

- A pessoa confirmou as telas de login, avaliações e respostas, equipe/permissões, conexão com Google e Facebook, configuração da automação e onboarding; não pediu outras para a primeira versão.
- O design system da Síntese Labs está anexado em docs/design-system/ e será usado no site.
- Mesa10 tem logo própria aprovada em 2026-12-16. As logos da Síntese Labs servem apenas como referência da marca de origem.

### modeling · Falhas e travas da IA

- A pessoa quer o fluxo normal totalmente automático, sem aprovação humana prévia.
- A pessoa pediu guardrails e travas contra respostas inadequadas, mas ainda não definiu as categorias específicas.
- Para indisponibilidade, pediu novas tentativas e modelos alternativos; provedores, limites de tentativas e custos não foram escolhidos.
- Dedução técnica comunicada: validar formato, regras e moderação antes da chamada de publicação; se nenhuma tentativa passar, manter pendente e não declarar publicação.

### architecture · Critério de entrega das integrações

- A pessoa escolheu exigir publicação automática real tanto no Google quanto no Facebook antes da primeira entrega.
- A pessoa aceita criar as contas verificadas necessárias e usar mocks para desenvolver, mas mocks não demonstram publicação real.

### architecture · Linguagens conhecidas pela equipe

- A pessoa informou Python para o backend e React com TypeScript para o frontend.
- Após comparação com Django, a pessoa escolheu FastAPI para o backend.

### architecture · Escala esperada

- A pessoa informou que o projeto começa como piloto, sem estimativa confiável de comércios ou avaliações por mês.
- A aplicação deve ser capaz de crescer para atender comércios em todo o Brasil.

### architecture · Hospedagem

- A pessoa escolheu Cloudflare para o piloto, após receber comparação com Railway e Render.
- Pesquisa oficial confirma React em Pages, FastAPI em Python Workers, Cron Triggers, Queues e D1; o conjunto real de bibliotecas e integrações ainda precisa de prova.
- A escolha entre D1 e PostgreSQL externo, assim como o plano de cobrança, será tratada nas próximas decisões de arquitetura e custo.

### architecture · Dados pessoais e IA

- A pessoa quer conservar avaliações, respostas e dados do autor no Mesa10 por cerca de três anos para consultar histórico e reconhecer autores recorrentes.
- O nome e o identificador de autor não devem ser enviados à IA; texto e nota podem ser enviados após mascarar dados pessoais detectáveis no texto.
- O estabelecimento pode encerrar a conta e pedir exclusão dos dados locais; prazos operacionais, backups, exceções legais e dados publicados em canais externos ainda precisam de regra detalhada.
- A ANPD não fixa retenção universal de três anos; finalidade, base legal, responsabilidades e eventual transferência internacional serão validadas antes da implementação.

### architecture · Pesquisa de opções gratuitas

- A pessoa pediu pesquisa antes de escolher D1 ou PostgreSQL e plano gratuito ou pago; a pesquisa levou à escolha registrada em D-005.
- Recomendação pesquisada e aprovada: Pages, Python Workers Free, D1 Free, Queues Free e Workers AI para um piloto de custo de plataforma zero dentro das cotas, com eventual migração a decidir para Workers Paid e distribuição/migração do banco conforme métricas.
- O limite de 10 ms de CPU por invocação no Workers Free, a cota diária de IA, o teto de 500 MB por banco D1 Free e a retenção de 24 horas da fila não permitem prometer operação automática contínua sem verificação.

### architecture · Escolha de custo e expansão

- A pessoa aprovou Pages, Python Workers Free, D1 Free, Cron Triggers, Queues Free e Workers AI dentro da franquia gratuita para o piloto (D-005).
- A arquitetura registra tarefas duráveis, deduplicação, reconciliação, métricas e gatilhos para ampliar execução ou banco quando necessário.
- A contratação de Workers Paid, escolha de banco externo ou distribuição de D1 depende de nova decisão diante dos dados do piloto; nenhuma cobrança foi autorizada.
- `docs/architecture.md` foi conferido contra FR-01 a FR-15, NFR-01 a NFR-07 e UC-01 a UC-04; lacunas de publicação no Facebook, CPU gratuita, detalhes de IA e privacidade foram explicitadas.

### plan · Ordem das entregas

- A sequência vigente é: base mínima; contratos e simuladores dos dois canais; telas e fluxo completo; segurança e resistência a falhas; entrega com simulação identificada (D-008/D-009).
- As integrações externas exigem credenciais, permissões e prova futura; o simulador não comprova publicação nas plataformas.

### plan · Testes e liberação

- A pessoa aprovou que mudanças só sejam integradas ou publicadas depois que os testes automáticos passarem.
- A pessoa e sua equipe desenvolverão o software e são responsáveis por entregá-lo funcionando a Erick; Erick é o destinatário da entrega e manterá o produto depois.
- A divisão interna de papéis e a forma precisa de aceite por Erick ainda serão definidas no plano; a liberação técnica ficará com a equipe até a entrega.

### plan · Equipe e proposta de divisão

- Informado: Sofia, Pedro e Calderón são full stack com maior inclinação para backend; Lucas atua em DevOps e dados.
- A pessoa definiu a divisão: Pedro e Sofia desenvolvem conjuntamente backend e frontend do produto; Calderón e Lucas trabalham conjuntamente no modelo de IA, processamento e deploys na Cloudflare.
- A proposta anterior que separava as integrações Google e Facebook entre Pedro e Calderón não foi adotada. As integrações de produto ficam com Pedro e Sofia, com apoio de Calderón e Lucas nas interfaces de IA e infraestrutura.
- Cada mudança terá testes automáticos e revisão por outra pessoa da equipe; a divisão interna de cada par pode mudar por tarefa sem alterar estas frentes.

### plan · Plano concluído

- `docs/plan.md` reúne cinco fases e 18 tarefas, com uma spec por tarefa em `docs/specs/` e dependências explícitas.
- `docs/test-plan.md` liga T-001 a T-023 às tarefas responsáveis; testes automáticos são condição para integrar e publicar mudanças.
- As fases 1 e 2 entregam base executável e prova dos contratos com dados sintéticos antes do produto completo. D-008 substitui D-001 no aceite da primeira entrega.

## Decisions

- D-001 · Publicação automática real nos dois canais para a primeira entrega · decided
- D-002 · FastAPI no backend com React e TypeScript no frontend · replaced
- D-003 · Hospedagem do piloto na Cloudflare · replaced
- D-004 · Retenção e envio reduzido de dados à IA · decided
- D-005 · Piloto gratuito na Cloudflare com caminho de expansão · replaced
- D-006 · Identificadores técnicos em inglês com interface e documentação em português · decided
- D-007 · Remoção de endpoints HTTP de escrita de smoke após comprovação · decided
- D-008 · Aceite com avaliações sintéticas nos dois canais; substitui D-001 · decided
- D-009 · Adaptador Meta substituível e modo sintético · decided
- D-010 · Pages com Supabase para autenticação, dados e execução · decided

## Open points

- Google exige perfil verificado e ativo há mais de 60 dias para solicitar acesso à API; não há empresa piloto. A leitura e publicação externas em ambos os canais ficam para validação futura.
- A referência Meta de `Recommendation` indica descontinuação em v22.0+, e não há rota de resposta comprovada. Permissões, revisão e eventual custo Meta ainda precisam de apuração; nenhuma despesa foi autorizada.
- Não há prazo fechado nem teto de custo; responsável pela aprovação e critérios finais dependem de acordo com Erick.
- Definir base legal, papéis de controlador e operador, aviso de privacidade e eventual transferência internacional antes da implementação.
- Permissões iniciais de gerente e funcionário antes da concessão pelo dono ainda não foram definidas; a especificação pode usar ausência de acesso como padrão, se necessário.
- Falta definir os critérios concretos para selecionar avaliações na configuração inicial e se o dono pode alterá-los depois.
- Edição e exclusão de respostas já publicadas nas plataformas de origem dependem de pesquisa técnica.
- Detalhar o início da contagem dos três anos, a exclusão de backups e o prazo para atender encerramento da conta ou pedido individual.
- A logo própria Mesa10 foi aprovada; a leitura em tamanho pequeno e o uso do design system devem ser conferidos com a meta de acessibilidade das telas.
- Regras concretas de resposta inadequada, limites de tentativas e comportamento final após esgotamento serão refinados no desenho técnico e nos testes.
- D1 Free e Workers AI foram escolhidos para o piloto; a compatibilidade e o uso real de FastAPI em Workers Free precisam ser medidos. A contratação de plano pago, distribuição do D1 ou mudança de banco exigem decisão futura.
- D-010 substitui esse plano para a próxima arquitetura. A prévia Cloudflare existente permanece até migração e validação. Supabase Free pode pausar e seu e-mail integrado é limitado; não há garantia de automação contínua gratuita nem autorização de plano pago.
- A tarefa 01-08 introduziu migrações PostgreSQL e RLS de leitura, testadas em banco local descartável. Auth real, funções de escrita, dados da prévia e deploy Supabase seguem pendentes.
- O job PostgreSQL de 01-08 passou no GitHub (PR #53). A função atômica de cadastro inicial de 03-01 passou em PostgreSQL local e sua interface passou nas checagens de frontend; o fluxo ainda não foi ligado a um projeto Supabase.
- A tarefa 01-09 concluiu a função de saúde em Edge Functions TypeScript: checagem Deno no CI e publicação na prévia isolada `mesa10-preview` em 2026-12-16 (GET 200, POST 405). Desempenho, Auth hospedado e operação seguem pendentes em T-031.
- O roteiro `docs/playbooks/supabase-preview.md` registra o projeto de prévia criado em 2026-12-16; migrações, Auth e frontend ainda não foram ligados a ele. O workflow de prévia passa URL e chave publicável do GitHub Environment para o build do Pages quando forem configuradas.
- `npx --yes blueprintlabs@0.4.1 check` roda localmente (2026-12-16). Problema restante: código legado (`backend/`, `wrangler.jsonc`) ainda cita D-002/D-003/D-005 e fica até a troca da prévia; a T-030 passa a apontar 04-02 no PR #73.

- 2026-12-16: 01-09 integrada (PR #62); leituras sintéticas Google e Meta (02-01, 02-03) integradas (PRs #66 e #67, este com pedido de mudanças de Calderón sem nova revisão); CI do PostgreSQL passou a usar o espelho público da AWS (PR #70).
- 04-01 em revisão (PR #69): mascaramento, uma tentativa por modelo e travas determinísticas; avaliação real no Workers AI deu 5/5. Na comparação de 7 casos × 5, Mistral Small 3.1 aprovou 34/35 e Llama 3.3 seguiu a injeção de desconto 5/5 (barrada pela trava). Recomendação: Mistral principal e Llama alternativo, a confirmar pela equipe. Os testes usaram a conta Cloudflare pessoal de Lucas; falta decidir a conta da prévia e produção.
- 02-04 em revisão (PR #72): resposta simulada Meta com idempotência e consulta para reconciliação. A Meta documenta a leitura por `/ratings`, mas não a resposta a recomendações.
- Spec 04-02 reescrita para Supabase Cron, `pgmq` e Edge Functions (PR #71); propõe entregar a base de fila antes de 03-05/03-06, o que muda o plano e depende da equipe. `docs/architecture.md` atualizado para D-010 (PR #73).
- 02-02 (publicação simulada Google, #5) está liberada e sem início; é o caminho para 03-05 e, depois, 04-02.

## Next question

Revisar os PRs #69, #71, #72 e #73; decidir conta da cota do Workers AI, ordem dos modelos e se a 04-02 sai em duas partes; iniciar a 02-02 e aplicar as migrações na prévia `mesa10-preview` sem substituir a prévia Cloudflare antes da validação.
