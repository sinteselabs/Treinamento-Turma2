# Arquitetura

**Projeto:** Mesa10 · **Versão:** 0.1 · **Data:** 2026-11-20

> **Em resumo:** D-010 aprovou migrar para site React/TypeScript em Cloudflare Pages, Supabase Auth, PostgreSQL com RLS e Edge Functions TypeScript, Cron e Queues. O corpo abaixo descreve a arquitetura Cloudflare anterior e permanece como histórico da prévia ainda ativa; o alvo e a sequência de transição estão em `docs/supabase-migration.md`. D-008/D-009 mantêm aceite sintético identificado; integração externa real não foi comprovada.

## Transição aprovada em D-010

A arquitetura alvo troca `identity` por Supabase Auth e vínculo local usuário–comércio; `authorization` passa a combinar RLS em toda tabela exposta e verificação explícita nas Edge Functions que usam credenciais administrativas. Migrações PostgreSQL substituirão o esquema D1 antes de qualquer fluxo de produto. Supabase Cron dispara coleta e reconciliação; Queues armazena IDs e uma função consumidora busca as mensagens. O serviço de IA continua atrás de um adaptador HTTP, preservando D-004. Contratos de estado, idempotência, isolamento, D-008 e D-009 continuam válidos. Nenhum dado ou tráfego foi migrado por esta decisão.

Os alvos de NFR-04 (95% das listas em 3 s), NFR-05 (95% das sugestões em 20 s) e NFR-06 (autorização no servidor) exigem nova evidência no Supabase. O plano Free pode pausar; a equipe não deve declarar automação contínua nem custo total zero. A comparação e as cotas datadas estão em `docs/research.md`.

> **Vigência:** referências a publicação real como condição da primeira entrega nas seções históricas abaixo são substituídas por D-008/D-009. Nenhum resultado simulado deve receber estado de publicação externa confirmada.

## Visão geral

```text
Navegador ──HTTPS──> Pages (React/TypeScript)
    └──────────────> Python Worker (FastAPI)
                         ├──> D1 (contas, comércio, avaliações, estados)
                         ├──> Google Business Profile / Meta (conexão e ações)
                         └──> Queues (IDs de tarefas)
Cron Trigger ──> coleta e recuperação ──> D1 + Queues
Queue consumer ──> mascaramento ──> Workers AI ──> travas ──> Google/Meta
                                            └──> D1 (resultado confirmado)
```

O servidor é a autoridade para isolamento por comércio, permissões, seleção de avaliações e publicação. A fila transporta IDs; D1 conserva o estado recuperável. Não se pressupõe que a plataforma externa forneça chave de idempotência: quando o resultado de envio é incerto, consultar o canal antes de tentar outra vez. Cada parte deve ser medida no piloto antes de prometer capacidade nacional.

## Partes

| Parte | Onde roda | Responsabilidade |
|---|---|---|
| Site | Cloudflare Pages | Onboarding, login, avaliações, equipe, conexões e automação; usa o design system anexado. |
| API | Python Worker com FastAPI | Autenticação, autorização, consultas e comandos do comércio; valida entradas. |
| Dados | Cloudflare D1 Free | Estado durável, vínculos entre comércio e canal, avaliações, respostas, tarefas e auditoria mínima. |
| Coleta e recuperação | Cron Trigger em Python Worker | Busca somente avaliações novas e reencaminha tarefas pendentes; frequência a definir com limites das APIs. |
| Processamento | Cloudflare Queues e consumidor Python | Gera, valida e publica respostas; reconhece ou reagenda mensagens. |
| IA | Cloudflare Workers AI | Modelo principal e alternativo elegíveis à franquia gratuita; modelos exatos ainda serão escolhidos. |
| Integrações | APIs oficiais Google e Meta | Recebe avaliações e publica/edita/apaga quando a operação oficial estiver autorizada e comprovada. |

## Módulos e interfaces internas

| Módulo | Dono das regras | Oferece aos demais | Usa |
|---|---|---|---|
| `identity` | Contas, sessões e convite | `require_actor()` → pessoa e comércio autenticados | D1 |
| `authorization` | Seis permissões independentes e isolamento | `require_permission(actor, action, commerce_id)` | `identity`, D1 |
| `channels` | Autorização e adaptadores Google/Meta | `fetch_new_reviews`, `get_reply`, `publish_reply`, `edit_reply`, `delete_reply` → resultado do canal | APIs externas |
| `reviews` | Avaliações, autor, seleção e deduplicação | `record_review`, `list_reviews`, `eligible_for_automation` | `channels`, D1 |
| `responses` | Texto, versão, estado e publicação | `create_draft`, `reserve_publication`, `confirm_result`, `mark_uncertain` | `reviews`, `channels`, D1 |
| `automation` | Enfileiramento, tentativas e reconciliação | `enqueue_review`, `process_task`, `reconcile_pending` | D1, Queues, `responses`, `ai` |
| `ai` | Mascaramento, geração e travas | `draft_reply(review, tone)` → texto aprovado ou motivo de bloqueio | Workers AI |

Os adaptadores de canal e o acesso ao banco ficam atrás de interfaces próprias. Isso permite mudar uma API ou migrar o banco sem espalhar regras específicas pela aplicação; não elimina o custo de migração dos dados.

## Organização prevista do código

```text
frontend/                 site React/TypeScript, telas e componentes
backend/app/api/          rotas FastAPI e contratos HTTP
backend/app/domain/       identidade, permissões, avaliações, respostas, automação e IA
backend/app/adapters/     D1, Queues, Workers AI, Google e Meta
backend/migrations/       mudanças versionadas do esquema D1
tests/                    verificações de domínio, integração e ponta a ponta
```

Esta árvore orienta as tarefas; nenhum arquivo de aplicação foi criado na entrevista.

## Dados

| Conjunto | Conteúdo principal | Dados pessoais |
|---|---|---|
| Comércio, usuário, papel e permissão | Identificação, e-mail, vínculo e ações autorizadas | Sim, da equipe |
| Conexão de canal | ID do comércio, canal, estado e autorização técnica | Pode conter identificador de conta; segredo protegido |
| Avaliação e autor | ID do canal, texto, nota, data, nome/ID de autor se fornecidos | Sim, inclusive no texto |
| Resposta e tentativa | Texto, versão, estado, ID externo, horário e erro reduzido | Pode conter |
| Configuração de automação | Critérios escolhidos pelo dono, ativação e tom | Possivelmente, se futuramente usar autor |
| Tarefa pendente | ID da avaliação, etapa, próxima tentativa e controle de duplicidade | Referência indireta |

Toda linha de negócio tem `commerce_id`; toda consulta e alteração verifica o comércio autenticado. IDs externos são únicos dentro de comércio e canal. Os dados de autor permanecem no Mesa10 para histórico; o serviço de IA recebe texto tratado e nota, sem nome ou ID do autor (D-004). Retenção alvo de cerca de três anos, com prazo exato, expiração e exclusão em backups ainda a detalhar.

## Fluxos principais

### UC-01 · Cadastro e permissões

```text
Dono -> Site -> API: convidar ou alterar permissões
API -> identity/authorization: confirmar dono e mesmo comércio
API -> D1: salvar conta e seis concessões independentes
Site <- API: estado efetivo
```

Gerente e funcionário começam sem permissões concedidas (dedução conservadora, sujeita à validação). Cada rota e tarefa verifica a permissão no servidor; a interface somente reflete o resultado.

### UC-02 · Conexão, coleta e consulta

```text
Dono -> API -> Canal: autorizar conexão
Cron -> Canal: buscar avaliações novas a partir do marco da conexão
Cron -> D1: gravar ID externo, comércio, texto, nota e autor
Cron -> D1/Queues: registrar tarefa elegível e enfileirar seu ID
Usuário -> API -> D1: listar avaliações do próprio comércio com paginação
```

Conexões vencidas e falhas de sincronização ficam visíveis; não se apresentam avaliações desatualizadas como recém sincronizadas.

### UC-03 · Geração e publicação automática

```text
Queue -> D1: carregar tarefa e reservar publicação da avaliação elegível
Queue -> ai: retirar identificadores, mascarar PII, gerar com modelo principal
ai -> ai: validar formato, regras do produto e conteúdo
ai -> Workers AI: tentar modelo alternativo dentro do limite se necessário
Queue -> Canal: consultar resposta existente e publicar uma única vez
Queue -> D1: gravar sucesso confirmado, falha ou resultado incerto
Queue -> Queues: reconhecer ou reagendar conforme o estado
```

**Estados da resposta:** `pendente → gerando → validando → pronta → publicando → publicada`; de qualquer etapa antes da confirmação: `falha_temporaria → pendente` dentro do limite; `bloqueada` se nenhuma resposta passar; `resultado_incerto` se o canal não confirmar. Nunca declarar `publicada` antes da confirmação do canal. Critérios de seleção, limites de tentativas e modelos concretos continuam como parâmetros a fechar no plano de tarefas e com Erick.

### UC-04 · Enviar, editar ou apagar

O servidor exige a permissão específica e uma versão atual da resposta; uma alteração concorrente devolve conflito e pede recarga. O adaptador consulta a capacidade do canal, executa a ação e só exibe efeito externo confirmado. Exclusão local de dados ao encerrar conta não equivale a exclusão de conteúdo já público no Google ou Facebook.

## Quando algo falha

| Nº | Falha | Ação do sistema | O que a pessoa vê | Origem |
|---|---|---|---|---|
| F-01 | Google/Meta indisponível ou autorização expirada | Reagendar coleta/publicação dentro de limite e registrar falha; reconectar quando necessário | Estado da conexão e última sincronização | UC-02, UC-03 |
| F-02 | IA falha, esgota cota ou resposta reprova nas travas | Tentativas limitadas e modelo alternativo; manter pendente ou bloqueada sem publicação | Motivo resumido e estado da avaliação | FR-14, FR-15 |
| F-03 | Canal não confirma publicação | Marcar resultado incerto e consultar canal antes de nova tentativa | “Publicação ainda não confirmada” | UC-03, D-001 |
| F-04 | Tarefa sai da fila ou é entregue novamente | Estado persistido em D1, rotina de recuperação e verificação antes de publicar | Estado único, sem resposta duplicada | UC-03, D-005 |
| F-05 | Duas pessoas editam a mesma resposta | Controle de versão aceita a primeira alteração e rejeita a segunda | Conflito e pedido de recarga | UC-04 |
| F-06 | Acesso a outro comércio ou ação não permitida | Bloquear no servidor e registrar evento sem revelar dados | Acesso negado | FR-02, FR-04 |
| F-07 | D1 ou Worker atinge cota gratuita | Manter tarefas em estado recuperável quando possível e sinalizar interrupção; não afirmar automação ativa | Aviso de automação indisponível | D-005 |

Os textos exatos de aviso são deduções e serão conferidos com a equipe no desenho das telas.

## Qualidades

| Nº | Qualidade | Meta | Como atender | Como verificar | Origem |
|---|---|---|---|---|---|
| Q-01 | Idioma e datas | pt-BR e formato brasileiro | Formatação no site; horários armazenados em UTC | Teste das telas e fronteiras de data | NFR-01 |
| Q-02 | Acessibilidade | WCAG 2.2 AA nas jornadas essenciais | Componentes com teclado, foco e semântica; revisar exemplos do design system | Auditoria automática e manual | NFR-02, NFR-07 |
| Q-03 | Dispositivos | ≥360 px e duas versões recentes dos navegadores indicados | Layout responsivo e testes de navegador | Matriz de navegador e largura | NFR-03 |
| Q-04 | Lista de avaliações | 95% em até 3 s, até 100 itens/página | Site estático, paginação, índices por comércio e data | Medição em conexão estável | NFR-04 |
| Q-05 | Sugestão de IA | 95% em até 20 s sem nova tentativa | Processamento assíncrono, estados visíveis e texto editado salvo no site | Medição do piloto | NFR-05 |
| Q-06 | Proteção de acesso | HTTPS e zero acessos cruzados ou sem permissão | Auth e autorização por rota e por tarefa | Testes com dois comércios e seis permissões | NFR-06, FR-02–04 |
| Q-07 | Custo inicial | US$ 0 de plataforma dentro das cotas gratuitas; sem garantia de custo total | Pages/Workers/D1/Queues/Workers AI Free, métricas e alertas | Painéis de uso e fatura | D-005 |
| Q-08 | Expansão | Medir antes dos limites e planejar aumento nacional | Separação dos módulos, IDs por comércio, tarefas duráveis, migrações versionadas | Carga com número crescente de comércios e avaliações | Critério declarado, D-005 |
| Q-09 | Retenção e minimização | Cerca de 3 anos e mascaramento antes da IA | Expiração, exclusão e filtro de dados enviados; definição jurídica pendente | Testes de exclusão e payload | D-004 |

## Custo de operação

| Serviço | Plano do piloto | Mensal dentro da cota | Quando muda |
|---|---|---|---|
| Pages estático | Free | US$ 0 | Recursos pagos adicionais ou domínio próprio |
| Python Workers e Cron | Free | US$ 0 | 100 mil chamadas/dia, 10 ms de CPU por invocação ou outros limites; Workers Paid mínimo US$ 5/mês, se escolhido depois |
| D1 | Free | US$ 0 | 500 MB por banco, 5 GB agregados e cotas diárias de linhas |
| Queues | Free | US$ 0 | 10 mil operações/dia; mensagens duram 24 h |
| Workers AI | Franquia gratuita | US$ 0 | 10 mil Neurons/dia somados; modelos pagos e excedentes exigem decisão futura |
| Domínio, e-mail e APIs externas | Não escolhidos | Não estimado | Dependem de provedores e volume |

**Uso esperado:** piloto sem estimativa informada de estabelecimentos ou avaliações. US$ 0 significa somente permanência nas cotas, sem domínio próprio, e-mail pago ou outros serviços. A primeira entrega automática pode exigir plano pago se CPU ou cotas gratuitas impedirem D-001; voltar à pessoa antes de contratar. Não há teto mensal para o cenário nacional; estimar com medidas do piloto.

## Segurança e privacidade

- Segredos de integração e chaves de serviço ficam em segredos da plataforma; nunca no site, repositório, banco em texto aberto ou logs. A forma de renovação e armazenamento de tokens depende da API de cada canal.
- O dono administra concessões; gerente/funcionário só acessam ações concedidas. O servidor usa o comércio da sessão autenticada, nunca um ID enviado pelo cliente como autoridade.
- O texto da avaliação passa por redução de dados pessoais antes da IA; guardar registros mínimos de bloqueio sem duplicar o conteúdo bruto nos logs. O mascaramento não garante anonimização.
- Expiração, pedidos de exclusão, backups, base legal, papéis de controlador/operador e transferência internacional precisam de política final antes de usar dados reais em produção (D-004).
- HTTPS, proteção contra requisições indevidas, validação de callbacks e trilha mínima de ações de publicação e permissões entram nos testes da implementação.

## Conferência com os requisitos

Conferido em 2026-11-20 contra FR-01 a FR-15, NFR-01 a NFR-07, UC-01 a UC-04 e os critérios do estado. Os módulos e fluxos cobrem acesso/permissões (FR-01–04, FR-12–13), canais e consultas (FR-05), geração e publicação manual/automática (FR-06–11, FR-14–15). Q-01 a Q-09 cobrem os alvos não funcionais e custo/escala. F-01 a F-07 cobrem falhas entre serviços e ações concorrentes.

| Lacuna | Consequência | Tratamento |
|---|---|---|
| Publicação automática em recomendações do Facebook não comprovada | FR-09 e D-001 podem impedir a primeira entrega | Prova com conta autorizada antes de declarar entrega; D-001 continua em vigor. |
| CPU de 10 ms no Workers Free e compatibilidade das bibliotecas não comprovados | FR-09/14/15 podem não caber no plano gratuito | Prova integrada e medição; se falhar, decisão posterior sobre Workers Paid antes da entrega. |
| Critérios de seleção, modelos, tentativas e operações externas de edição/exclusão ainda sem detalhe | Comportamento pode variar nas tarefas | Refinar nos contratos e specs; não inventar disponibilidade da API. |
| Retenção exata, base legal, responsáveis e transferência não fechados | Dados reais não devem ser tratados sem política definida | Fechar com Erick e revisão jurídica antes de operação real. |
| Meta de escala nacional sem volume | Sem previsão de custo ou capacidade | Medir piloto, definir gatilhos e projetar distribuição do D1 ou migração antes do teto. |

## Decisões que sustentam o desenho

- D-001 · Publicação automática real nos dois canais para a primeira entrega.
- D-002 · FastAPI no backend com React e TypeScript no frontend.
- D-003 · Hospedagem do piloto na Cloudflare.
- D-004 · Retenção e envio reduzido de dados à IA.
- D-005 · Piloto gratuito na Cloudflare com caminho de expansão.

## Pontos em aberto

| Nº | Ponto | Depende de |
|---|---|---|
| 1 | Capacidade oficial de publicar, editar e apagar respostas a recomendações no Facebook | Meta, conta autorizada, D-001 |
| 2 | Critérios de seleção de avaliações, tom, modelos, limite de tentativas e travas específicas | Erick e specs de IA |
| 3 | Base legal, papéis de tratamento, prazo exato e exclusão em backups | Erick e revisão jurídica |
| 4 | Plano pago, divisão de D1 ou banco externo após medição | Nova decisão da pessoa, sem cobrança automática |
| 5 | Domínio, e-mail de convite e monitoração externa | Plano de entrega e custo medido |
