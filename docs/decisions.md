# Decisões

Cada decisão do projeto fica aqui, da mais antiga para a mais recente. Uma decisão alterada recebe uma nova entrada.

## D-001 · Publicação automática real nos dois canais para a primeira entrega

- **Decisão:** a primeira entrega do Mesa10 só ocorre depois de demonstrar publicação automática de respostas reais tanto em Google Business Profile quanto em recomendações do Facebook, em contas autorizadas. Mocks podem servir ao desenvolvimento e aos testes internos, mas não comprovam este critério de entrega.
- **Motivo:** a pessoa escolheu preservar a automação integral nos dois canais como condição da primeira entrega, mesmo que isso exija configurar contas verificadas e adie a entrega.
- **Alternativas:** entregar Google com publicação automática e Facebook com sugestão para cópia manual foi proposto para reduzir dependência de uma API de escrita ainda não confirmada; a pessoa não o escolheu.
- **Decidido por:** pessoa responsável pelo projeto, nesta entrevista · **Data:** 2026-11-20
- **Fontes:** documentação oficial do Google Business Profile e da Meta lida em 2026-11-20; comparação em `docs/research.md`.
- **Situação:** decided
- **A testar:** com perfis reais autorizados, receber avaliação nova em cada canal, gerar resposta, passar pelas travas e confirmar a publicação no canal de origem. Verificar especificamente se a API da Meta permite responder a recomendações e quais permissões exige.

## D-002 · FastAPI no backend com React e TypeScript no frontend

- **Decisão:** usar Python com FastAPI no backend e React com TypeScript no frontend. Vite é a opção inicial de build do frontend, reversível antes da implementação. Banco, worker e hospedagem serão decididos separadamente.
- **Motivo:** a pessoa escolheu FastAPI após comparar com Django; Python e React/TypeScript já são tecnologias conhecidas pela equipe.
- **Alternativas:** Django com Django REST Framework foi recomendado pelas funções integradas de contas, permissões e dados, mas a pessoa preferiu FastAPI. A equipe implementará explicitamente autenticação, isolamento por comércio e permissões.
- **Decidido por:** pessoa responsável pelo projeto, nesta entrevista · **Data:** 2026-11-20
- **Fontes:** documentação oficial do Django, Django REST Framework, FastAPI, React e Vite lida em 2026-11-20; comparação em `docs/research.md`.
- **Situação:** replaced by D-010
- **A testar:** com FastAPI, um comércio não acessa dados de outro e cada permissão é verificada no servidor. Confirmar que a execução em segundo plano escolhida não perde nem duplica respostas após falhas.

## D-003 · Hospedagem do piloto na Cloudflare

- **Decisão:** hospedar o site e os serviços do piloto na Cloudflare, mantendo FastAPI no backend e React com TypeScript no frontend. A arquitetura proposta usa Pages para o site e Python Workers para a API, com Cron Triggers e Queues para automação; a escolha do banco de dados e do plano de cobrança permanece aberta.
- **Motivo:** a pessoa escolheu Cloudflare para o piloto, preservando a meta de baixo custo inicial e capacidade de crescer para o Brasil inteiro.
- **Alternativas:** Railway Hobby, Railway Pro e Render Hobby foram comparados e apresentados; a pessoa escolheu Cloudflare. D1 e PostgreSQL externo são alternativas ainda abertas para o banco.
- **Decidido por:** pessoa responsável pelo projeto, nesta entrevista · **Data:** 2026-11-20
- **Fontes:** documentação oficial de Cloudflare para Pages, Python Workers, FastAPI, Cron Triggers, Queues, D1 e preços, lida em 2026-11-20; comparação em `docs/research.md`.
- **Situação:** replaced by D-010
- **A testar:** implantar uma prova integrada de FastAPI em Python Workers com as bibliotecas necessárias, autenticação, banco escolhido, Cron Triggers e consumidor Queues; medir custo e latência. A exigência de testes reais da D-001 foi substituída para a primeira entrega por D-008.

## D-004 · Retenção e envio reduzido de dados à IA

- **Decisão:** guardar avaliações, respostas e dados do autor disponibilizados pelos canais por cerca de três anos para consulta e reconhecimento de avaliações repetidas. Antes de gerar resposta com IA, retirar nome e identificador do autor e mascarar dados pessoais detectáveis no texto; enviar somente texto tratado e nota necessários à geração. Permitir a exclusão dos dados mantidos pelo Mesa10 quando o estabelecimento encerrar a conta. O prazo exato por categoria, as exceções legais e os prazos operacionais de exclusão serão definidos antes da implementação.
- **Motivo:** a pessoa quer histórico útil para o estabelecimento, inclusive para perceber avaliações repetidas da mesma pessoa, sem transmitir à IA os dados de identificação que o sistema conserva.
- **Alternativas:** guardar apenas texto sem autor ou por menos tempo reduziria dados mas perderia o histórico desejado; enviar texto integral e identidade do autor à IA simplificaria o fluxo mas contrariaria a preferência de minimização.
- **Decidido por:** pessoa responsável pelo projeto, nesta entrevista · **Data:** 2026-11-20
- **Fontes:** orientação da ANPD sobre prazo, finalidade, direitos e transferência internacional, e LGPD, consultadas em 2026-11-20; análise em `docs/research.md`.
- **Situação:** decided
- **A testar:** expiração e exclusão antecipada de dados locais, inclusive cópias e registros conforme a política final; reconhecimento do mesmo autor somente com identificador confiável do canal; confirmação de que nome e identificador não chegam ao provedor de IA e avaliação do mascaramento em textos com dados pessoais ou sensíveis.

## D-005 · Piloto gratuito na Cloudflare com caminho de expansão

- **Decisão:** começar o piloto com React estático em Cloudflare Pages, FastAPI em Python Workers Free, D1 Free para dados, Cron Triggers e Queues Free para automação, e Workers AI dentro da franquia gratuita. Projetar estados persistidos, recuperação de tarefas e proteção contra publicação duplicada desde o início. A migração para Workers Paid, a divisão dos bancos D1 ou a mudança de banco serão decisões posteriores, baseadas no consumo medido; nenhuma cobrança está autorizada por esta decisão. O critério de D-001 foi posteriormente substituído por D-008 para a primeira entrega.
- **Motivo:** a pessoa priorizou opções gratuitas agora e preparação para escala nacional, aceitando a recomendação pesquisada. Os componentes escolhidos têm franquias gratuitas documentadas e podem ser ampliados, embora o limite de 10 ms de CPU por invocação em Workers Free seja um risco concreto ao FastAPI e às travas da automação.
- **Alternativas:** Cloudflare Free com PostgreSQL Neon Free acrescentaria um fornecedor e teria pausas da computação; Cloudflare Free com Supabase Free poderia ter o projeto pausado por baixa atividade; Cloudflare Workers Paid + D1 aumentaria o limite de CPU por mínimo de US$ 5/mês, mas não foi escolhido agora.
- **Decidido por:** pessoa responsável pelo projeto, nesta entrevista · **Data:** 2026-11-20
- **Fontes:** páginas oficiais de preços e limites de Cloudflare, Neon e Supabase lidas em 2026-11-20; comparação e plano de escala em `docs/research.md`.
- **Situação:** replaced by D-010
- **A testar:** implantar FastAPI, autenticação, D1, fila, mascaramento e guardrails em Workers Free e medir CPU; aferir consumo de armazenamento, operações de fila e Neurons da IA; comprovar recuperação após 24 horas e fluxo simulado nos dois canais conforme D-008. Qualquer plano pago requer decisão própria.

## D-006 · Identificadores técnicos em inglês com interface e documentação em português

- **Decisão:** usar inglês (`snake_case` no banco e contratos JSON) para nomes de tabelas, colunas, valores de `status`/enums, código-fonte e contratos da API do Mesa10, mantendo a interface do usuário (rótulos, mensagens e formatação) e a documentação do projeto em português (`pt-BR`).
- **Motivo:** a pessoa escolheu a opção recomendada para manter consistência com Python/FastAPI, TypeScript e SQL, evitar mistura de idiomas entre as duas frentes (Pedro/Sofia e Calderón/Lucas) e desacoplar o texto exibido ao comerciante das chaves técnicas persistidas.
- **Alternativas:** adotar português em todo o banco e API aproximaria os nomes dos documentos de produto, mas geraria mistura com convenções das bibliotecas; manter inglês na estrutura e português apenas nos valores de `status` criaria inconsistência de idioma dentro das mesmas tabelas.
- **Decidido por:** Lucas (pessoa responsável nesta sessão, aceitando a recomendação) · **Data:** 2026-12-03
- **Fontes:** revisão da migração inicial D1 (`01-05`) frente a `docs/data-model.md`, `docs/architecture.md` e critérios da equipe em `.blueprint/state.md`.
- **Situação:** decided
- **A testar:** conferir na revisão das migrações D1 (`01-05` e migrações incrementais futuras) e dos contratos HTTP/UI que todos os identificadores e valores de `status` no banco e na API estão em inglês, com tradução para `pt-BR` na interface.

## D-007 · Remoção de endpoints HTTP de escrita de smoke após comprovação

- **Decisão:** não manter endpoints HTTP de escrita sem autenticação (como `POST /health/queue-smoke`) expostos na API de prévia após a comprovação do smoke test; a verificação de escrita/consumo de filas permanece nos adaptadores (`backend/app/adapters/cloudflare.py`) e nos testes automatizados, enquanto a superfície HTTP pública da prévia expõe apenas leitura diagnóstica controlada (`GET /health` e `GET /health/bindings`, *fail-closed* fora de `local`/`preview`).
- **Motivo:** a pessoa aceitou a recomendação após o achado de revisão no PR #34 para eliminar o risco de drenagem das cotas gratuitas de Queues (10 mil ops/dia) e Workers por chamadas externas repetidas, sem depender de configuração externa de Cloudflare Access na API nem criar atrito com CORS ou futuros callbacks OAuth (Fase 2).
- **Alternativas:** manter `POST /health/queue-smoke` protegido por Cloudflare Access apenas nesse path foi considerado, mas manteria dependência de configuração manual fora do repositório para cada conta/ambiente e superfície desnecessária após a comprovação já registrada na 01-03.
- **Decidido por:** Lucas (aceitando a recomendação nesta sessão) · **Data:** 2026-12-08
- **Fontes:** revisão de segurança do PR #34 (issue #3), limites Cloudflare Free em `docs/research.md` (`D-005`) e evidência real da Queue em `docs/specs/01-03-cloudflare-base.md`.
- **Situação:** decided
- **A testar:** confirmar via teste automatizado e na URL real da prévia que `POST /health/queue-smoke` retorna `404` após o redeploy, e que nenhum endpoint de escrita futuro seja exposto sem autenticação/autorização (`T-012`, `T-019`).

## D-008 · Aceite com avaliações sintéticas nos dois canais

- **Decisão:** substitui D-001 como critério da primeira entrega. Erick autorizou demonstrar a leitura, geração e publicação automática de respostas com avaliações sintéticas de Google e Facebook, sem exigir publicação externa real nesta etapa. O produto deve identificar de forma inequívoca o modo simulado e não apresentar resposta simulada como publicada na plataforma. A integração real permanece objetivo futuro, condicionado a contas autorizadas e prova específica.
- **Motivo:** a equipe não dispõe de um negócio elegível nem de uma empresa piloto. O Google exige que o solicitante gerencie um Perfil da Empresa verificado e ativo há mais de 60 dias para pedir acesso à API; sem esse acesso não é possível comprovar o fluxo externo nesta entrega. Erick aceitou a demonstração sintética para o projeto avançar.
- **Alternativas:** manter D-001 bloquearia a entrega até obter contas reais; retirar os canais do produto perderia o fluxo central. A simulação aceita preserva a construção e o teste interno, com a limitação de não validar as plataformas externas.
- **Decidido por:** Erick, conforme autorização comunicada pela liderança do projeto · **Data:** 2026-12-11
- **Fontes:** autorização comunicada nesta sessão; [pré-requisitos do Google Business Profile](https://developers.google.com/my-business/content/prereqs) e [ausência de sandbox](https://developers.google.com/my-business/content/basic-setup), consultados em 2026-12-11.
- **Situação:** decided
- **A testar:** dados sintéticos realistas e variados; separação visível entre simulação e publicação externa; contratos de leitura, resposta, erros e reconciliação; nenhuma declaração de integração real sem evidência. Teste ponta a ponta externo fica pendente para uma etapa futura com contas autorizadas.

## D-009 · Adaptador Meta substituível e modo sintético

- **Decisão:** construir o fluxo Meta sobre um contrato de adaptador com implementação sintética agora e ponto de integração para uma implementação real futura. A troca de implementação deve exigir configuração e credenciais autorizadas, sem reescrever o domínio; não pressupõe que somente inserir uma chave baste para obter permissões ou uma operação de resposta. Nenhuma contratação ou despesa com a Meta foi autorizada por esta decisão.
- **Motivo:** Erick autorizou avançar sem acesso real à Meta, mantendo o Mesa10 preparado para conectar uma API quando a operação oficial e as permissões necessárias forem comprovadas.
- **Alternativas:** acoplar o fluxo diretamente a respostas simuladas dificultaria a troca; implementar e declarar a API real agora exigiria acesso e capacidades ainda não demonstrados.
- **Decidido por:** Erick, conforme autorização comunicada pela liderança do projeto · **Data:** 2026-12-11
- **Fontes:** autorização comunicada nesta sessão; [referência de recomendações](https://developers.facebook.com/docs/graph-api/reference/recommendation/), [comentários](https://developers.facebook.com/docs/graph-api/reference/object/comments) e [revisão de permissões](https://developers.facebook.com/docs/resp-plat-initiatives/app-review/introduction/), consultadas em 2026-12-11.
- **Situação:** decided
- **A testar:** paridade do contrato entre simulador e adaptador real futuro, isolamento de segredos, estados de autorização e publicação; verificar em conta real se há leitura e rota oficial de resposta a recomendações. Custo da API não foi confirmado; qualquer plano pago requer decisão própria antes de contratar.

## D-010 · Pages com Supabase para autenticação, dados e execução

- **Decisão:** manter o site React/TypeScript na Cloudflare Pages; usar Supabase Auth para e-mail/senha e login Google, PostgreSQL com RLS para dados e permissões, Edge Functions em TypeScript para operações de servidor, e Supabase Cron/Queues para agendamento e tarefas. O provedor de IA continua desacoplado; Workers AI pode ser chamado por HTTP se escolhido. A migração de prévia, dados e fluxos será feita em PRs separados, sem contratar plano pago automaticamente.
- **Motivo:** os benchmarks medianos informados pela equipe mostram FastAPI acima dos 10 ms de CPU do Workers Free em rotas usuais e hashing de senha incompatível com esse orçamento. A autenticação delegada elimina o hashing próprio, e o backend TypeScript retira o overhead medido do FastAPI; a base de produto ainda não foi construída, reduzindo retrabalho. A pessoa autorizou a mudança e pediu PRs em 2026-12-14.
- **Alternativas:** D-002/D-003/D-005 preservavam FastAPI/Workers/D1 Free, mas não comportam as medições no limite gratuito. Cloudflare Workers Paid com Supabase Auth preservaria mais Python e custaria no mínimo US$ 5/mês, além de eventuais custos do Auth; FastAPI externo com Supabase preservaria Python, mas adicionaria hospedagem e operação. Magic links/passkeys não substituem sozinhos o requisito atual de e-mail/senha.
- **Decidido por:** Pedro, ao pedir os PRs da migração nesta conversa · **Data:** 2026-12-14
- **Fontes:** benchmarks fornecidos pela equipe; pesquisa e documentação oficial de OWASP, Cloudflare e Supabase lidas em 2026-12-14 e registradas em `docs/research.md`.
- **Situação:** decided
- **A testar:** p95/p99, carga e custo; isolamento entre comércios e seis permissões no RLS e nas funções administrativas; cadastro, Google, recuperação de senha e SMTP; consumo, repetição e reconciliação de filas; operação durante pausa do Supabase Free; migração/rollback dos dados existentes. Plano gratuito não garante automação contínua, e qualquer contratação paga exige decisão específica.

## D-011 · Desmembrar as tarefas restantes em contrato e tela

- **Decisão:** as tarefas 03-04, 03-05, 03-06, 04-02, 04-03 e 05-01 mantêm número, issue e o trecho de tela ou ligação; o contrato, o backend ou a base que dependia só do esquema vira tarefa nova no fim da fase: 03-07 (consulta paginada de avaliações), 03-08 (funções de resposta), 03-09 (configuração e elegibilidade), 04-04 (base da fila), 04-05 (expiração agendada) e 05-03 (base de testes ponta a ponta e acessibilidade). Cada original passa a depender da sua parte nova.
- **Motivo:** o esquema (`reviews`, `responses`, `automation_configs`) e os adaptadores 02-01 a 02-04 já estão na main; misturar backend e tela deixava tudo atrás de 03-04. Seis tarefas passam a começar em paralelo, cada entrega abaixo de cerca de 400 linhas. Números estáveis seguem o método e o precedente de 02-05/02-06.
- **Alternativas:** dividir só a 04-02, como sugerido na revisão do PR #71, destravava apenas a frente de IA e infraestrutura; manter o plano deixava a 04-02 atrás de três entregas em série.
- **Decidido por:** Lucas, ao aceitar as recomendações · **Data:** 2026-12-17
- **Fontes:** `docs/plan.md`, specs das tarefas e migrações em `supabase/migrations/` na main de 2026-12-17; revisão de Sofia no PR #71.
- **Situação:** decided
- **A testar:** as tarefas novas não devem tocar os mesmos arquivos em paralelo; conferir ao integrar cada uma.

## D-012 · Responsáveis pelas tarefas desmembradas

- **Decisão:** Pedro e Sofia ficam com as telas (03-04, 03-05, 03-06) e com 03-07; Calderón assume 03-08 (funções de resposta sobre os adaptadores de canal); Lucas assume 04-04, 03-09 e 04-05; 05-03 fica com quem liberar primeiro. A revisão continua cruzando frentes em contratos compartilhados.
- **Motivo:** mantém cada frente no que conhece e tira de Pedro e Sofia o backend que não depende de tela, onde estava o gargalo.
- **Alternativas:** seguir as frentes à risca manteria Pedro e Sofia como gargalo; distribuir livremente pelo Playmaker deixaria as fronteiras de revisão menos claras.
- **Decidido por:** Lucas, ao aceitar as recomendações; a equipe confirma na revisão do PR · **Data:** 2026-12-17
- **Fontes:** frentes em `docs/plan.md` e AGENTS.md.
- **Situação:** decided
- **A testar:** -

## D-013 · Primeira onda paralela no Playmaker

- **Decisão:** `.playmaker/board.json` passa a listar 03-07, 03-08, 03-09, 04-04 e 04-05, com arquivos próprios por tarefa, até três execuções simultâneas e merge sempre com OK de uma pessoa (`mergePolicy: ask`).
- **Motivo:** o board anterior listava tarefas já integradas (04-01, 02-05, 02-06); a nova onda só tem tarefas independentes entre si.
- **Alternativas:** limitar o board às tarefas de Lucas evitaria mexer no que é de outros sem combinar; não usar o Playmaker deixaria cada pessoa puxar a sua.
- **Decidido por:** Lucas, ao aceitar as recomendações · **Data:** 2026-12-17
- **Fontes:** `.playmaker/board.json`.
- **Situação:** decided
- **A testar:** -

## D-014 · Integração GitHub do Supabase publica a main na prévia

- **Decisão:** a integração GitHub do Supabase liga a `main` ao projeto `mesa10-preview`; cada merge na `main` aplica as migrações novas de `supabase/migrations/` e publica as Edge Functions. Não há branches de prévia por PR.
- **Motivo:** publicação da prévia sem passo manual, mantendo o repositório como fonte; branches de prévia costumam gerar custo, que D-010 não autoriza.
- **Alternativas:** aplicar migrações e funções à mão pelo CLI, como em 01-09, que dá mais controle mas depende de quem lembra de rodar.
- **Decidido por:** Pedro, ao ligar a integração; conferido por Lucas pelo CLI · **Data:** 2026-12-16
- **Fontes:** `supabase branches list` em 2026-12-17: só a branch padrão `main`, com funções publicadas.
- **Situação:** decided
- **A testar:** plano da organização e bloqueio de branches de prévia não foram conferidos no painel; um merge com migração quebrada pode deixar a prévia pela metade, então PR com migração exige o job PostgreSQL verde e revisão antes do merge.
