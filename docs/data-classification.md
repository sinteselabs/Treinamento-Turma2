# Classificação de dados

**Projeto:** Mesa10 · **Versão:** 0.1 · **Data:** 2026-11-20

> **Em resumo:** O site guarda nome e e-mail da equipe e avaliações que podem identificar clientes finais. Respostas também podem conter dados pessoais. A primeira versão não guarda número de carteirinha. A pessoa indicou retenção de cerca de três anos, exclusão ao encerrar a conta do estabelecimento e mascaramento de dados pessoais antes da IA (D-004); o prazo exato, a base legal e o processo de exclusão ainda exigem definição.

## De quem são os dados

| Pessoa | Dados | Por que são necessários | Por quanto tempo |
|---|---|---|---|
| Dono, gerente e funcionário | Nome, e-mail, papel e permissões. | Criar contas e controlar o acesso. | Meta aproximada de três anos, sujeita a detalhamento por tipo de dado e encerramento da conta. |
| Cliente que avaliou o comércio | Texto, nota, nome e identificador de autor disponibilizados por Google ou Facebook, se presentes. | Mostrar a avaliação, preparar a resposta e reconhecer repetições do mesmo autor quando a plataforma fornece identificador estável. | Meta aproximada de três anos, sujeita a justificativa da finalidade e exclusão antecipada. |
| Pessoa mencionada numa resposta | Dados eventualmente escritos ou gerados no texto. | A resposta pode referir-se à avaliação. | Meta aproximada de três anos, sujeita a exclusão antecipada. |

## Sensibilidade

| Dado | Classificação inicial | Consequência para o projeto |
|---|---|---|
| Nome, e-mail, identificador de autor e texto identificável | Dado pessoal comum, a confirmar conforme o conteúdo. | Limitar por comércio e permissão; definir exclusão e acesso. |
| Credencial de integração, se necessária | Segredo técnico. | Guardar fora de documentos e logs; método de armazenamento será decidido na arquitetura. |
| Número de carteirinha | Não coletado na primeira versão. | Não criar campo ou importação para ele. |

Se o conteúdo de uma avaliação revelar informação especialmente delicada, a classificação e o tratamento devem ser revistos antes de enviá-lo à IA ou publicá-lo em resposta. Esta classificação não substitui a análise jurídica pendente.

## Quem pode ver

| Quem | O que vê | Como entra |
|---|---|---|
| Dono | Dados do próprio comércio e da equipe; avaliações e respostas. | Conta do site. |
| Gerente e funcionário | Avaliações e respostas do próprio comércio quando autorizados; acesso aos dados da equipe ainda não definido. | Conta do site com permissões concedidas. |
| Serviço de IA | Texto da avaliação e nota depois de retirar ou mascarar dados pessoais detectáveis no texto; sem nome ou identificador de autor do cliente e sem dados da equipe. | Integração técnica a decidir. |
| Google e Facebook | Respostas publicadas em seus próprios canais, quando a integração permitir. | Integração autorizada pelo comércio. |

## Tratamento previsto

- **Coleta:** a equipe é cadastrada no site; avaliações novas chegam das plataformas após conexão autorizada. O texto de informação apresentado às pessoas ainda precisa ser definido.
- **Exclusão:** o estabelecimento poderá pedir encerramento da conta e exclusão dos dados mantidos pelo Mesa10. Prazo operacional, backups, logs, exceções legais e efeito sobre respostas já publicadas nas plataformas externas ainda precisam ser definidos.
- **Solicitação de acesso:** fluxo para atender pedido de uma pessoa ainda não definido.
- **Incidente:** resposta, responsáveis e comunicação ainda não definidos.
- **IA:** a pessoa autorizou texto e nota da avaliação para geração, após retirar o nome e identificador do autor e mascarar dados pessoais detectáveis no texto. Nome, e-mail e número de carteirinha da equipe não são enviados; o número de carteirinha não será coletado. O mascaramento pode falhar, então devem existir testes e tratamento para textos sensíveis antes de escolher o provedor.

## Lei

A [ANPD informa](https://www.gov.br/anpd/pt-br/acesso-a-informacao/perguntas-frequentes) que a LGPD não fixa um prazo universal de retenção: ele depende da finalidade. Logo, três anos são a preferência inicial do produto, não uma exigência legal nem garantia de adequação. A LGPD prevê eliminação ao término do tratamento, com exceções específicas de conservação. Mesmo avaliações públicas podem conter dados pessoais sujeitos à LGPD. A [resolução da ANPD sobre transferência internacional](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024) exigirá análise antes de enviar dados pessoais a provedor de IA fora do Brasil. Falta atribuir os papéis de controlador e operador, definir base legal por finalidade, avisos e canal de solicitações.

## Pontos em aberto

- Confirmar com Erick quem controla os dados de funcionários e avaliadores e quem responde aos pedidos dessas pessoas.
- Precisar o marco inicial e o prazo de cerca de três anos por tipo de dado, a rotina de expiração e a exclusão de backups e registros.
- Definir o prazo operacional de exclusão quando a conta termina e como tratar solicitações de uma pessoa antes desse término.
- Especificar e medir o mascaramento de dados pessoais em texto livre, incluindo os casos que não podem ser enviados à IA com segurança.
- Definir tratamento quando a integração é desconectada e o efeito sobre respostas já publicadas fora do Mesa10.
- Definir base legal, transparência e transferência internacional conforme o provedor escolhido; registrar medidas na arquitetura e nos testes.
