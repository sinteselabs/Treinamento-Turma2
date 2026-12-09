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
- **Situação:** decided
- **A testar:** com FastAPI, um comércio não acessa dados de outro e cada permissão é verificada no servidor. Confirmar que a execução em segundo plano escolhida não perde nem duplica respostas após falhas.

## D-003 · Hospedagem do piloto na Cloudflare

- **Decisão:** hospedar o site e os serviços do piloto na Cloudflare, mantendo FastAPI no backend e React com TypeScript no frontend. A arquitetura proposta usa Pages para o site e Python Workers para a API, com Cron Triggers e Queues para automação; a escolha do banco de dados e do plano de cobrança permanece aberta.
- **Motivo:** a pessoa escolheu Cloudflare para o piloto, preservando a meta de baixo custo inicial e capacidade de crescer para o Brasil inteiro.
- **Alternativas:** Railway Hobby, Railway Pro e Render Hobby foram comparados e apresentados; a pessoa escolheu Cloudflare. D1 e PostgreSQL externo são alternativas ainda abertas para o banco.
- **Decidido por:** pessoa responsável pelo projeto, nesta entrevista · **Data:** 2026-11-20
- **Fontes:** documentação oficial de Cloudflare para Pages, Python Workers, FastAPI, Cron Triggers, Queues, D1 e preços, lida em 2026-11-20; comparação em `docs/research.md`.
- **Situação:** decided
- **A testar:** implantar uma prova integrada de FastAPI em Python Workers com as bibliotecas necessárias, autenticação, banco escolhido, Cron Triggers, consumidor Queues e chamadas externas; medir custo e latência do piloto. Continuam obrigatórios os testes reais de publicação em Google e Facebook de D-001.

## D-004 · Retenção e envio reduzido de dados à IA

- **Decisão:** guardar avaliações, respostas e dados do autor disponibilizados pelos canais por cerca de três anos para consulta e reconhecimento de avaliações repetidas. Antes de gerar resposta com IA, retirar nome e identificador do autor e mascarar dados pessoais detectáveis no texto; enviar somente texto tratado e nota necessários à geração. Permitir a exclusão dos dados mantidos pelo Mesa10 quando o estabelecimento encerrar a conta. O prazo exato por categoria, as exceções legais e os prazos operacionais de exclusão serão definidos antes da implementação.
- **Motivo:** a pessoa quer histórico útil para o estabelecimento, inclusive para perceber avaliações repetidas da mesma pessoa, sem transmitir à IA os dados de identificação que o sistema conserva.
- **Alternativas:** guardar apenas texto sem autor ou por menos tempo reduziria dados mas perderia o histórico desejado; enviar texto integral e identidade do autor à IA simplificaria o fluxo mas contrariaria a preferência de minimização.
- **Decidido por:** pessoa responsável pelo projeto, nesta entrevista · **Data:** 2026-11-20
- **Fontes:** orientação da ANPD sobre prazo, finalidade, direitos e transferência internacional, e LGPD, consultadas em 2026-11-20; análise em `docs/research.md`.
- **Situação:** decided
- **A testar:** expiração e exclusão antecipada de dados locais, inclusive cópias e registros conforme a política final; reconhecimento do mesmo autor somente com identificador confiável do canal; confirmação de que nome e identificador não chegam ao provedor de IA e avaliação do mascaramento em textos com dados pessoais ou sensíveis.

## D-005 · Piloto gratuito na Cloudflare com caminho de expansão

- **Decisão:** começar o piloto com React estático em Cloudflare Pages, FastAPI em Python Workers Free, D1 Free para dados, Cron Triggers e Queues Free para automação, e Workers AI dentro da franquia gratuita. Projetar estados persistidos, recuperação de tarefas e proteção contra publicação duplicada desde o início. A migração para Workers Paid, a divisão dos bancos D1 ou a mudança de banco serão decisões posteriores, baseadas no consumo medido e na capacidade de cumprir D-001; nenhuma cobrança está autorizada por esta decisão.
- **Motivo:** a pessoa priorizou opções gratuitas agora e preparação para escala nacional, aceitando a recomendação pesquisada. Os componentes escolhidos têm franquias gratuitas documentadas e podem ser ampliados, embora o limite de 10 ms de CPU por invocação em Workers Free seja um risco concreto ao FastAPI e às travas da automação.
- **Alternativas:** Cloudflare Free com PostgreSQL Neon Free acrescentaria um fornecedor e teria pausas da computação; Cloudflare Free com Supabase Free poderia ter o projeto pausado por baixa atividade; Cloudflare Workers Paid + D1 aumentaria o limite de CPU por mínimo de US$ 5/mês, mas não foi escolhido agora.
- **Decidido por:** pessoa responsável pelo projeto, nesta entrevista · **Data:** 2026-11-20
- **Fontes:** páginas oficiais de preços e limites de Cloudflare, Neon e Supabase lidas em 2026-11-20; comparação e plano de escala em `docs/research.md`.
- **Situação:** decided
- **A testar:** implantar FastAPI, autenticação, D1, fila, mascaramento, guardrails e chamadas externas em Workers Free e medir CPU; aferir consumo de armazenamento, operações de fila e Neurons da IA; comprovar recuperação após 24 horas e publicação real nos dois canais. Se limites gratuitos impedirem D-001, trazer a decisão de custo de volta antes de contratar plano pago.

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

## D-008 · Login por e-mail e senha com sessão em cookie

- **Decisão:** dono, gerente e funcionário entram com e-mail e senha. A senha é guardada somente como hash PBKDF2-HMAC-SHA256 com sal aleatório, e o número de iterações fica gravado no próprio hash para poder ser aumentado depois. Cada login abre uma sessão com token aleatório, enviado ao navegador em cookie `HttpOnly`, `Secure` e `SameSite=Lax`, e guardado no D1 apenas como SHA-256, com expiração e revogação no logout. O comércio da requisição vem sempre da sessão (FR-02, NFR-06).
- **Motivo:** a pessoa escolheu a opção recomendada porque não gera custo nem exige fornecedor novo, não acrescenta dado pessoal além de nome e e-mail, já previstos em `docs/data-model.md`, e usa a coluna `members.password_hash` da migração 0001.
- **Alternativas:** B · link mágico por e-mail dispensaria senha, mas exigiria escolher agora um provedor de envio de e-mail, com custo e decisão nova. C · entrar com Google (OIDC) obrigaria toda a equipe a ter conta Google e acoplaria o login à conexão do Perfil da Empresa (02-01).
- **Decidido por:** pessoa responsável pelo projeto, nesta sessão · **Data:** 2026-12-08
- **Fontes:** `docs/wireframes.md` (login com método a decidir), `docs/architecture.md` (módulo `identity`, limites de CPU), `backend/migrations/0001_init.sql`.
- **Situação:** decided
- **Pendências:** "esqueci a senha" e convites por e-mail ficam para quando houver serviço de e-mail; o link mágico pode entrar depois como complemento.
- **Implementação:** no Worker, o PBKDF2 usa WebCrypto (`crypto.subtle`), porque o Pyodide não tem `hashlib.pbkdf2_hmac`; no CPython, usa `hashlib`. Os dois geram o mesmo hash, com 600 mil iterações.
- **Custo medido (workerd local, 2026-12-08):** cerca de 400 ms de CPU por hash (390–470 ms), contra os 10 ms do Workers Free. Nem 10 mil iterações cabem (11–15 ms, mais cerca de 10 ms de base do FastAPI). **Publicar o login exige Workers Paid ou outra decisão registrada antes** (D-005); nenhuma cobrança foi autorizada.
- **A testar:** CPU real por invocação no Worker remoto, quando houver deploy.
