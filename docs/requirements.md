# Requisitos

**Projeto:** Mesa10 · **Versão:** 0.1 · **Data:** 2026-11-20

> **Em resumo:** A primeira entrega demonstra avaliações sintéticas de Google e Facebook e respostas automáticas nos simuladores, com origem explicitamente identificada (D-008/D-009). A integração externa real não está comprovada. O dono controla permissões; não há prazo fechado e o custo deve ser mínimo.

> **Vigência:** D-008 substitui o critério externo de D-001 nas linhas históricas abaixo. FR-09 é validado no modo sintético nesta entrega; publicação nas plataformas exige nova prova.

## O que é o sistema

Site para pequenos e médios comércios acompanharem avaliações e prepararem respostas com apoio de IA. Esta é uma proposta da equipe; a aceitação final do escopo e das prioridades depende de Erick.

## Requisitos funcionais

| Nº | Requisito verificável | Prioridade | Origem |
|---|---|---|---|
| FR-01 | Dono, gerente e funcionário entram e saem de suas contas no site. | Primeira versão | Descoberta: login e equipe |
| FR-02 | Uma conta vinculada a um comércio não consegue consultar ou alterar avaliações, respostas, usuários ou configurações de outro comércio. | Primeira versão | Descoberta: isolamento multi-tenant |
| FR-03 | O dono convida gerentes e funcionários e concede ou retira, separadamente, as permissões de ver avaliações, escrever respostas, publicar respostas, editar respostas, apagar respostas e configurar a publicação automática. | Primeira versão | Pessoa, nesta entrevista |
| FR-04 | Gerentes e funcionários sem uma permissão não conseguem executar a ação correspondente, mesmo ao tentar acessar diretamente a função do servidor. | Primeira versão | Deduzido de FR-03 e da descoberta |
| FR-05 | Um usuário com acesso a avaliações vê no site avaliações novas com a plataforma de origem identificada. Na primeira entrega, os dados são sintéticos e marcados como simulados; avaliações reais dependem de conexão futura. | Primeira versão conforme D-008 | Pessoa, nesta entrevista; D-008 |
| FR-06 | Um usuário autorizado a escrever solicita uma sugestão de resposta à IA para uma avaliação e escolhe o tom da sugestão. | Primeira versão | Pessoa e descoberta |
| FR-07 | Um usuário autorizado a escrever pode editar uma resposta antes de enviá-la manualmente. A revisão humana não é obrigatória no fluxo automático. | Primeira versão | Pessoa, nesta entrevista |
| FR-08 | Quando a plataforma de origem permitir integração de publicação, um usuário autorizado pode publicar a resposta pelo site, sem aprovação adicional do dono, e ver o resultado da tentativa. | Desejável na primeira versão | Pessoa, nesta entrevista; viabilidade pendente |
| FR-09 | Com a automação habilitada e uma avaliação selecionada, o sistema gera resposta com IA sem revisão humana prévia e confirma o resultado no adaptador do canal. Na primeira entrega, a publicação é simulada e identificada; a publicação externa depende de prova futura. | Condição da primeira entrega conforme D-008 | Pessoa, nesta entrevista; D-008/D-009 |
| FR-10 | O dono pode editar e apagar respostas, e conceder separadamente essas permissões a gerentes e funcionários; mudanças na plataforma de origem dependem de integração disponível. | Primeira versão no site; efeito externo pendente | Pessoa, nesta entrevista |
| FR-11 | Na configuração inicial, o dono seleciona quais avaliações entram na publicação automática; pode delegar a configuração a outra pessoa da equipe. | Desejável na primeira versão | Pessoa, nesta entrevista; critérios de seleção pendentes |
| FR-12 | O dono cadastra gerentes e funcionários diretamente no site, sem importar planilha ou sistema anterior. | Primeira versão | Pessoa, nesta entrevista |
| FR-13 | O dono encontra um fluxo inicial para cadastrar o comércio, conectar os dois canais e escolher quais avaliações podem receber respostas automáticas. | Primeira versão | Pessoa (onboarding); etapas deduzidas das funções já definidas |
| FR-14 | Antes de qualquer publicação automática, o servidor valida a resposta gerada contra formato, regras do produto e checagem de conteúdo; uma falha impede a chamada de publicação e fica registrada. | Primeira versão, se houver publicação automática | Pessoa (guardrails); mecanismo deduzido de pesquisa |
| FR-15 | Em falha temporária de geração, o sistema faz tentativas limitadas e usa um modelo alternativo configurado; se nenhum resultado passar nas travas, mantém a avaliação pendente sem publicação. | Primeira versão, se houver publicação automática | Pessoa (retries e fallback); estado final deduzido |

## Quem pode fazer o quê

| Tipo de usuário | Pode | Não pode | Requisito |
|---|---|---|---|
| Dono | Convidar gerentes e funcionários; conceder e retirar as seis permissões individualmente; editar e apagar respostas; configurar a automação. | Acessar dados de outro comércio. | FR-02, FR-03, FR-10, FR-11 |
| Gerente | Ver, escrever, publicar, editar, apagar ou configurar a automação quando o dono conceder cada permissão. | Convidar pessoas, administrar permissões ou executar ação não concedida. | FR-03, FR-04, FR-10, FR-11 |
| Funcionário | Ver, escrever, publicar, editar, apagar ou configurar a automação quando o dono conceder cada permissão. | Convidar pessoas, administrar permissões ou executar ação não concedida. | FR-03, FR-04, FR-10, FR-11 |

## Requisitos não funcionais

Os alvos abaixo são deduções iniciais para permitir testes; podem ser corrigidos pela equipe ou por Erick.

| Nº | Requisito verificável | Prioridade | Origem |
|---|---|---|---|
| NFR-01 | A interface da primeira versão usa português do Brasil; datas são apresentadas no formato brasileiro. | Primeira versão | Deduzido do contexto da descoberta e do idioma dos documentos |
| NFR-02 | As telas e os fluxos essenciais atendem à WCAG 2.2, nível AA. | Primeira versão | Deduzido para um site usado por comerciantes e equipes |
| NFR-03 | Os fluxos essenciais funcionam em telas de 360 px de largura ou mais e nas duas versões mais recentes de Chrome, Edge, Firefox e Safari. | Primeira versão | Deduzido para acesso por site em celular e computador |
| NFR-04 | Com até 100 avaliações exibidas por página, 95% das aberturas da lista concluem em até 3 segundos em conexão estável, excluído o tempo de sincronização externa. | Primeira versão | Alvo deduzido de uso rápido e intuitivo na descoberta |
| NFR-05 | Sem necessidade de nova tentativa, 95% das solicitações de sugestão da IA concluem em até 20 segundos; falhas são mostradas sem perder o texto que a pessoa já editou. | Primeira versão | Alvo deduzido para o fluxo de respostas |
| NFR-06 | O site opera somente por HTTPS e bloqueia no servidor toda tentativa de acesso a dados ou ações de outro comércio ou sem permissão. | Primeira versão | Deduzido dos dados pessoais e de FR-02/FR-04 |
| NFR-07 | As telas usam os tokens de cores, tipografia e espaçamento de `docs/design-system/`; componentes reutilizados precisam atender NFR-02. | Primeira versão | Pessoa, nesta entrevista; acessibilidade deduzida |

## Limites

- Não há prazo fechado para a primeira entrega.
- Gastar o mínimo possível para hospedar o site e usar IA; não foi fixado teto mensal.
- A pessoa escolheu Cloudflare para o piloto (D-003) e aprovou o conjunto de planos gratuitos com caminho de expansão (D-005). Contratar um plano pago exige decisão futura; o custo de domínio e e-mail ainda não foi estimado.
- A descoberta aceita hospedagem nos EUA e indica que Erick manterá o produto após a entrega; confirmar com ele os contratos e o tratamento internacional de dados antes de operar com clientes reais.
- Acesso técnico a Google e Facebook e limites das APIs ainda precisam de validação com contas reais; a primeira entrega demonstra o fluxo sintético nos dois canais (D-008/D-009).

## Fora da primeira versão

- Controle de estoque.
- Controle de jornadas e demais características laborais de funcionários.
- Importação de avaliações antigas e de cadastros existentes da equipe.
- Número de carteirinha do funcionário.

## Como saberemos que funcionou

Na proposta da equipe, dois comércios conseguem entrar sem enxergar dados um do outro; o dono concede e retira cada permissão; avaliações sintéticas de Google e Facebook aparecem com origem e modo identificados; a IA gera respostas em tom escolhido. A primeira entrega exige o fluxo automático nos dois simuladores, sem revisão humana prévia (D-008/D-009). Um usuário autorizado também pode responder diretamente pelo adaptador; o dono pode editar e apagar respostas simuladas e delegar essas ações. A aceitação final dos demais critérios ainda depende de Erick.

## Pontos em aberto

| Nº | Ponto | Depende de |
|---|---|---|
| 1 | Meios de acesso às avaliações reais de Google e Facebook e autorização necessária de cada comércio. | Pesquisa técnica e Erick |
| 2 | Comprovar a publicação automática em recomendações do Facebook; se a API não permitir, D-001 terá de ser reavaliada antes da primeira entrega. | Pesquisa técnica, contas autorizadas e pessoa responsável |
| 3 | Quem aprova a entrega e confirma prioridades e critérios finais. | Erick |
| 4 | Permissões iniciais de gerente e funcionário antes da concessão pelo dono. | Equipe e Erick |
| 5 | Metas deduzidas de idioma, acessibilidade, dispositivos e desempenho. | Equipe e Erick |
| 6 | Escopo de atualização das informações do negócio citado na descoberta. | Erick |
| 7 | Quais critérios o dono pode usar para selecionar avaliações na configuração inicial e se pode alterá-los depois. | Equipe e Erick |
| 8 | Suporte de cada plataforma para editar ou apagar respostas publicadas e comportamento quando não houver suporte. | Pesquisa técnica e Erick |
| 9 | Regras concretas de bloqueio, limites de tentativas, modelos principal e alternativo e tratamento de dados pela IA. | Equipe, Erick e decisões de arquitetura |
