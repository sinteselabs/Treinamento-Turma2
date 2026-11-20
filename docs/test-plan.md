# Plano de testes

**Projeto:** Mesa10 · **Versão:** 0.1 · **Data:** 2026-11-20

> **Em resumo:** A primeira entrega exige publicação automática real nos dois canais. Este plano liga as decisões D-001 a D-005, os casos de falha F-01 a F-07 e as qualidades Q-01 a Q-09 da arquitetura a verificações concretas. As tarefas responsáveis serão preenchidas no plano de execução.

## A verificar

| Nº | O que verificar | Nível | Origem | Tarefa | Como | Situação |
|---|---|---|---|---|---|---|
| T-001 | Uma avaliação nova em Google e outra em Facebook recebem respostas geradas e publicadas automaticamente nas plataformas de origem. | Ponta a ponta | D-001 | 05-01 | Usar perfis reais autorizados, configurar a automação, criar avaliações de teste e conferir a resposta no Google e no Facebook; mocks não contam como aprovação. | A fazer |
| T-002 | Com FastAPI, isolamento por comércio, permissões no servidor e recuperação de falhas evitam acesso indevido e respostas duplicadas. | Integração | D-002 | 03-02 e 04-02 | Exercitar dois comércios, cada permissão e retomada de trabalho após interrupção do worker escolhido. | A fazer |
| T-003 | O conjunto escolhido funciona na Cloudflare e suporta a automação sem perder nem duplicar publicações. | Integração e carga | D-003 | 01-03 e 04-02 | Implantar FastAPI com suas bibliotecas, autenticação, banco escolhido, Cron Triggers, Queues e chamadas externas; medir latência, consumo e retomada após falhas no piloto. | A fazer |
| T-004 | Dados do autor ficam no Mesa10 para o histórico, mas nome e identificador não chegam à IA; textos com dados pessoais são tratados antes do envio. | Integração e privacidade | D-004 | 04-01 | Inspecionar payloads enviados ao provedor com avaliações de teste contendo nome, e-mail, telefone, endereço e dados sensíveis; verificar bloqueio quando o mascaramento não for confiável. | A fazer |
| T-005 | Dados locais expiram conforme a política final de cerca de três anos e podem ser excluídos quando o estabelecimento encerra a conta. | Integração e privacidade | D-004 | 04-03 | Simular expiração, encerramento e restauração de backup; confirmar a exclusão local e informar separadamente o que permanece nos canais externos ou por exceção legal. | A fazer |
| T-006 | FastAPI, D1, Queues, Cron e Workers AI funcionam dentro das cotas gratuitas no cenário medido; tarefas sobrevivem à expiração de 24 horas da fila. | Integração e medição | D-005 | 04-02 | Implantar fluxo mínimo no plano Free, medir CPU por invocação, armazenamento, operações e Neurons; simular perda/expiração da mensagem e recuperação pelo estado do D1. | A fazer |
| T-007 | Falha ou vencimento da autorização Google/Meta não produz sucesso falso nem perde avaliações novas. | Integração | F-01 | 02-01 e 02-03 | Revogar autorização e simular timeout, conferir estado de conexão, última sincronização e retomada. | A fazer |
| T-008 | Falha ou cota da IA e rejeição pelas travas não publicam resposta. | Integração e adversarial | F-02 | 04-01 | Simular timeout, quota e saídas inadequadas; conferir tentativas limitadas, modelo alternativo e estado pendente/bloqueado. | A fazer |
| T-009 | Resultado incerto no canal não é tratado como publicação confirmada nem causa duplicata. | Integração | F-03 | 04-02 | Interromper resposta do canal após envio, consultar estado externo antes de repetir e verificar mensagem no site. | A fazer |
| T-010 | Reentrega ou perda de mensagem não duplica publicação e pode ser recuperada. | Integração | F-04 | 04-02 | Entregar a mesma mensagem duas vezes e interromper consumidor; executar reconciliação agendada. | A fazer |
| T-011 | Duas edições simultâneas não substituem silenciosamente uma resposta. | Integração | F-05 | 03-05 | Enviar duas versões concorrentes e conferir conflito na segunda. | A fazer |
| T-012 | Ação sem permissão ou de outro comércio é bloqueada no servidor. | Integração de segurança | F-06 | 03-02 | Exercitar seis ações por papel e acesso cruzado com IDs de outro comércio. | A fazer |
| T-013 | Ao atingir uma cota gratuita, o produto informa indisponibilidade e preserva o estado recuperável quando possível. | Integração | F-07 | 04-02 | Simular rejeição por cota de Worker, D1, Queues e IA; conferir estado e aviso. | A fazer |
| T-014 | Idioma e datas seguem pt-BR e formato brasileiro. | Interface | Q-01 | 03-03 | Conferir telas, mensagens e datas próximas da virada de dia. | A fazer |
| T-015 | Jornadas essenciais atendem WCAG 2.2 AA, inclusive com teclado e leitor de tela. | Acessibilidade | Q-02 | 05-01 | Auditoria automática e manual de login, onboarding, avaliações, respostas e permissões. | A fazer |
| T-016 | Telas funcionam a partir de 360 px e nos navegadores indicados. | Interface | Q-03 | 05-01 | Conferir layouts e jornadas nas duas versões recentes de Chrome, Edge, Firefox e Safari. | A fazer |
| T-017 | Lista de até 100 avaliações por página atende 95% em até 3 s. | Desempenho | Q-04 | 05-01 | Medir aberturas em conexão estável com dados do piloto ou cenário equivalente. | A fazer |
| T-018 | Sugestões sem nova tentativa atendem 95% em até 20 s e falhas não perdem texto editado. | Desempenho e interface | Q-05 | 05-01 | Medir tempo de geração e simular falhas durante edição. | A fazer |
| T-019 | HTTPS e autorização por comércio e ação são aplicados em todas as rotas e tarefas. | Segurança | Q-06 | 03-01 e 03-02 | Testar transporte, sessões, acesso cruzado e chamadas diretas ao servidor. | A fazer |
| T-020 | Uso e custos do piloto são visíveis e não há cobrança não decidida. | Operação | Q-07 | 01-03 | Conferir plano Free, métricas por produto e ausência de contratação paga; registrar limiares e alertas. | A fazer |
| T-021 | A arquitetura mantém isolamento e desempenho sob crescimento simulado e identifica quando ampliar banco e execução. | Carga | Q-08 | 05-01 | Crescer comércios/avaliações em cenário de teste, medir tamanho D1, CPU, fila, erros e atraso. | A fazer |
| T-022 | Retenção, exclusão e redução do payload enviado à IA seguem a política final. | Privacidade | Q-09 | 04-03 | Conferir contagem de prazo, exclusão, logs e conteúdo de requisições à IA. | A fazer |
| T-023 | AI-01 produz respostas pertinentes para avaliações normais e bloqueia instruções maliciosas, ofensas, recusas, saídas vazias ou inválidas antes da publicação. | Avaliação de IA | AI-01 | 04-01 | Executar os cinco exemplos de `docs/ai-features.md`, conferir tom e conteúdo, e repetir após troca de modelo ou instrução. | A fazer |
