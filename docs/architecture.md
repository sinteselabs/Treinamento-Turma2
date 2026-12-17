# Arquitetura

**Projeto:** Mesa10 · **Versão:** 0.2 · **Data:** 2026-12-16

> **Em resumo:** Pela D-010, o site React/TypeScript fica no Cloudflare Pages e o resto vai para o Supabase: Auth, PostgreSQL com RLS, Edge Functions TypeScript, Cron e Queues (`pgmq`). A IA continua atrás de um adaptador HTTP (Workers AI no piloto). D-008/D-009 mantêm aceite com canais sintéticos identificados; integração externa real não foi comprovada. A sequência de transição está em `docs/supabase-migration.md`; a prévia Cloudflare anterior (FastAPI, D1, Queues) segue ativa até a troca e está descrita no histórico deste arquivo no Git (versão 0.1).

Os alvos de NFR-04 (95% das listas em 3 s), NFR-05 (95% das sugestões em 20 s) e NFR-06 (autorização no servidor) exigem evidência no Supabase. O plano Free pode pausar; a equipe não deve declarar automação contínua nem custo total zero. Nenhum resultado simulado recebe estado de publicação externa confirmada.

## Visão geral

```text
Navegador ──HTTPS──> Pages (React/TypeScript, chave publicável)
    ├──────────────> Supabase Auth (sessão, e-mail/senha, Google)
    ├──────────────> PostgreSQL via API de dados (leitura sob RLS, RPCs)
    └──────────────> Edge Functions (ações privilegiadas, JWT validado)
                         ├──> Google / Meta (simuladores na primeira entrega)
                         └──> pgmq (IDs de respostas)
Supabase Cron ──> Edge Function de agendamento ──> coleta, criação da resposta, reconciliação
Edge Function consumidora ──> mascaramento ──> Workers AI ──> travas ──> canal
                                                  └──> PostgreSQL (resultado confirmado)
```

O servidor é a autoridade para isolamento por comércio, permissões, seleção de avaliações e publicação. A fila transporta IDs; `responses` no PostgreSQL conserva o estado recuperável. Não se pressupõe que a plataforma externa forneça chave de idempotência: quando o resultado de envio é incerto, consultar o canal antes de tentar outra vez. Cada parte deve ser medida no piloto antes de prometer capacidade nacional.

## Partes

| Parte | Onde roda | Responsabilidade |
|---|---|---|
| Site | Cloudflare Pages | Onboarding, login, avaliações, equipe, conexões e automação; usa o design system. Só a chave publicável vai ao bundle. |
| Identidade | Supabase Auth | Contas, sessão, e-mail/senha, Google e recuperação. Login Google é distinto da conexão Google Business Profile. |
| Dados | Supabase PostgreSQL | Estado durável, vínculos comércio–canal, avaliações, respostas e auditoria mínima. RLS em toda tabela exposta; escritas por RPC ou Edge Function. |
| Ações privilegiadas | Edge Functions TypeScript | Validam JWT e associação atual antes de usar credencial administrativa; segredos só no servidor. |
| Coleta e recuperação | Supabase Cron + Edge Function | Busca avaliações novas, cria respostas elegíveis e reencaminha pendências; frequência a definir com limites das APIs. |
| Processamento | Supabase Queues (`pgmq`) + Edge Function consumidora | Gera, valida e publica respostas; remove a mensagem só depois de gravar o estado. |
| IA | Workers AI via REST (adaptador HTTP) | Modelo principal e alternativo na franquia gratuita, configurados por ambiente; recomendação na spec 04-01 (PR #69). |
| Integrações | Simuladores Google e Meta; APIs oficiais depois | Recebem avaliações e publicam respostas sintéticas identificadas; operação real depende de permissões e prova (D-009). |

## Módulos e interfaces internas

| Módulo | Dono das regras | Oferece aos demais | Usa |
|---|---|---|---|
| `identity` | Contas, sessões e convite | Usuário autenticado e associação ao comércio | Supabase Auth, `members` |
| `authorization` | Seis permissões independentes e isolamento | Políticas RLS e verificação nas funções | `identity`, PostgreSQL |
| `channels` | Autorização e adaptadores Google/Meta | `fetch_new_reviews`, `publish_reply`, `get_reply` (edição e exclusão a definir) | Simuladores, APIs externas |
| `reviews` | Avaliações, autor, seleção e deduplicação | Gravação idempotente e consulta paginada por comércio | `channels`, PostgreSQL |
| `responses` | Texto, versão, estado e publicação | Reserva por atualização condicional, confirmação, resultado incerto | `reviews`, `channels`, PostgreSQL |
| `automation` | Enfileiramento, tentativas e reconciliação | Agendamento, consumo e reconciliação (04-02) | Cron, `pgmq`, `responses`, `ai` |
| `ai` | Mascaramento, geração e travas | `generateReply(review, tone, config)` → texto aprovado ou motivo | Workers AI |

Os adaptadores de canal e a IA ficam atrás de interfaces próprias, o que permite trocar uma API ou um provedor sem espalhar regras específicas pela aplicação.

## Organização do código

```text
frontend/                         site React/TypeScript, telas e componentes
supabase/migrations/              esquema PostgreSQL, RLS, RPCs (e, em 04-02, fila e Cron)
supabase/tests/                   testes PostgreSQL descartáveis (RLS, permissões, onboarding)
supabase/functions/               Edge Functions (health, google-reviews, meta-reviews, ...)
supabase/functions/_shared/ai/    mascaramento, geração e travas (04-01)
backend/                          app FastAPI e D1 legados, mantidos até a troca da prévia
```

O mapa detalhado por área fica em `docs/code-roadmap.md`.

## Dados

| Conjunto | Conteúdo principal | Dados pessoais |
|---|---|---|
| Comércio, membro e permissão | Identificação, e-mail, vínculo com `auth.users` e ações autorizadas | Sim, da equipe |
| Conexão de canal | Comércio, canal, estado, marco da conexão e autorização técnica | Pode conter identificador de conta; segredo protegido |
| Avaliação e autor | ID do canal, texto, nota ou recomendação, data, nome/ID do autor se fornecidos | Sim, inclusive no texto |
| Resposta | Texto, origem, versão, estado, modelo, ID externo, horário e erro reduzido | Pode conter |
| Configuração de automação | Critérios escolhidos pelo dono, ativação e tom | Possivelmente, se futuramente usar autor |
| Mensagem da fila | Somente o ID da resposta | Referência indireta |

Toda linha de negócio tem `commerce_id` e a RLS restringe acesso ao comércio do usuário. IDs externos são únicos dentro de comércio e canal. Os dados de autor permanecem no Mesa10 para histórico; a IA recebe texto mascarado e nota, sem nome ou ID do autor (D-004). Retenção alvo de cerca de três anos, com prazo exato, expiração e exclusão em backups ainda a detalhar. Detalhes em `docs/data-model.md`.

## Fluxos principais

### UC-01 · Cadastro e permissões

```text
Dono -> Site -> Auth: criar conta ou entrar
Dono -> Site -> RPC/Edge Function: criar comércio, convidar ou alterar permissões
RPC -> PostgreSQL: confirmar dono e mesmo comércio; salvar seis concessões independentes
Site <- RLS: estado efetivo
```

Gerente e funcionário começam sem permissões concedidas. Cada RPC, função e tarefa verifica a permissão no servidor; a interface somente reflete o resultado.

### UC-02 · Conexão, coleta e consulta

```text
Dono -> Edge Function -> Canal: autorizar conexão
Cron -> Edge Function -> Canal: buscar avaliações novas a partir do marco da conexão
Edge Function -> PostgreSQL: gravar ID externo, comércio, texto, nota e autor
Edge Function -> PostgreSQL/pgmq: criar resposta elegível e enfileirar seu ID
Usuário -> API de dados (RLS): listar avaliações do próprio comércio com paginação
```

Conexões vencidas e falhas de sincronização ficam visíveis; não se apresentam avaliações desatualizadas como recém sincronizadas.

### UC-03 · Geração e publicação automática

```text
Consumidor -> PostgreSQL: reservar a resposta por atualização condicional
Consumidor -> ai: retirar identificadores, mascarar PII, gerar com modelo principal
ai -> ai: validar formato, regras do produto e conteúdo
ai -> Workers AI: tentar modelo alternativo dentro do limite se necessário
Consumidor -> Canal: consultar resposta existente e publicar uma única vez
Consumidor -> PostgreSQL: gravar sucesso confirmado, falha ou resultado incerto
Consumidor -> pgmq: remover a mensagem depois de gravar o estado
```

**Estados da resposta** (`responses.status`): `pending → generating → validating → ready → publishing → published`; antes da confirmação, `temporary_failure → pending` dentro do limite; `blocked` se nenhuma resposta passar; `uncertain_result` se o canal não confirmar. Nunca declarar `published` antes da confirmação do canal. O índice único de resposta publicada por avaliação impede duplicata. Critérios de seleção e limites de tentativas são fechados em 03-06 e 04-02.

### UC-04 · Enviar, editar ou apagar

O servidor exige a permissão específica e uma versão atual da resposta; uma alteração concorrente devolve conflito e pede recarga. O adaptador consulta a capacidade do canal, executa a ação e só exibe efeito externo confirmado. Exclusão local de dados ao encerrar conta não equivale a exclusão de conteúdo já público no Google ou Facebook.

## Quando algo falha

| Nº | Falha | Ação do sistema | O que a pessoa vê | Origem |
|---|---|---|---|---|
| F-01 | Google/Meta indisponível ou autorização expirada | Reagendar coleta/publicação dentro de limite e registrar falha; reconectar quando necessário | Estado da conexão e última sincronização | UC-02, UC-03 |
| F-02 | IA falha, esgota cota ou resposta reprova nas travas | Tentativas limitadas e modelo alternativo; manter pendente ou bloqueada sem publicação | Motivo resumido e estado da avaliação | FR-14, FR-15 |
| F-03 | Canal não confirma publicação | Marcar resultado incerto e consultar canal antes de nova tentativa | “Publicação ainda não confirmada” | UC-03, D-008 |
| F-04 | Mensagem perdida, entregue de novo ou consumidor interrompido | Estado persistido em `responses`, reserva condicional, reconciliação pelo Cron e consulta antes de publicar | Estado único, sem resposta duplicada | UC-03, D-010 |
| F-05 | Duas pessoas editam a mesma resposta | Controle de versão aceita a primeira alteração e rejeita a segunda | Conflito e pedido de recarga | UC-04 |
| F-06 | Acesso a outro comércio ou ação não permitida | Bloquear por RLS ou na função e registrar evento sem revelar dados | Acesso negado | FR-02, FR-04 |
| F-07 | Cota gratuita atingida (banco, funções, Workers AI) ou projeto pausado | Manter respostas em estado recuperável e sinalizar interrupção; não afirmar automação ativa | Aviso de automação indisponível | D-010 |

Os textos exatos de aviso são deduções e serão conferidos com a equipe no desenho das telas.

## Qualidades

| Nº | Qualidade | Meta | Como atender | Como verificar | Origem |
|---|---|---|---|---|---|
| Q-01 | Idioma e datas | pt-BR e formato brasileiro | Formatação no site; horários armazenados em UTC | Teste das telas e fronteiras de data | NFR-01 |
| Q-02 | Acessibilidade | WCAG 2.2 AA nas jornadas essenciais | Componentes com teclado, foco e semântica | Auditoria automática e manual | NFR-02, NFR-07 |
| Q-03 | Dispositivos | ≥360 px e duas versões recentes dos navegadores indicados | Layout responsivo e testes de navegador | Matriz de navegador e largura | NFR-03 |
| Q-04 | Lista de avaliações | 95% em até 3 s, até 100 itens/página | Site estático, paginação, índices por comércio e data | Medição na prévia Supabase (T-031) | NFR-04 |
| Q-05 | Sugestão de IA | 95% em até 20 s sem nova tentativa | Processamento assíncrono, estados visíveis, timeout por modelo | Medição do piloto | NFR-05 |
| Q-06 | Proteção de acesso | HTTPS e zero acessos cruzados ou sem permissão | RLS em toda tabela exposta e verificação nas funções | Testes com dois comércios e seis permissões (T-029) | NFR-06, FR-02–04 |
| Q-07 | Custo inicial | US$ 0 de plataforma dentro das cotas gratuitas; sem garantia de custo total | Pages, Supabase Free e Workers AI Free, métricas e alertas | Painéis de uso e fatura | D-010 |
| Q-08 | Expansão | Medir antes dos limites e planejar aumento nacional | Módulos separados, IDs por comércio, estado durável, migrações versionadas | Carga com número crescente de comércios e avaliações | D-010 |
| Q-09 | Retenção e minimização | Cerca de 3 anos e mascaramento antes da IA | Expiração, exclusão e filtro de dados enviados; definição jurídica pendente | Testes de exclusão e payload (T-004) | D-004 |

## Custo de operação

| Serviço | Plano do piloto | Mensal dentro da cota | Quando muda |
|---|---|---|---|
| Pages estático | Free | US$ 0 | Recursos pagos adicionais ou domínio próprio |
| Supabase (Auth, PostgreSQL, Edge Functions, Cron, Queues) | Free | US$ 0 | 500 MB de banco por projeto; pausa após uma semana de pouca atividade; e-mail embutido limitado a duas mensagens por hora; Pro parte de US$ 25/mês. Cotas de funções e fila a medir na prévia. |
| Workers AI | Franquia gratuita | US$ 0 | 10 mil Neurons/dia somados entre os modelos; excedente exige Workers Paid ou outro provedor, com nova decisão |
| SMTP, domínio e APIs externas | Não escolhidos | Não estimado | Dependem de provedores e volume |

**Uso esperado:** piloto sem estimativa informada de estabelecimentos ou avaliações. US$ 0 significa somente permanência nas cotas. Nenhum plano pago está autorizado por D-010; voltar à pessoa antes de contratar. Fontes e datas em `docs/research.md` e `docs/supabase-migration.md`.

## Segurança e privacidade

- Segredos de integração e da IA ficam nos segredos das Edge Functions no Supabase; nunca no site, repositório, banco em texto aberto ou logs. O navegador recebe só URL e chave publicável.
- O dono administra concessões; gerente/funcionário só acessam ações concedidas. A RLS e as funções usam o usuário da sessão, nunca um ID de comércio enviado pelo cliente como autoridade.
- O texto da avaliação passa por mascaramento antes da IA; registros de bloqueio guardam só modelo e motivo, sem o conteúdo bruto. O mascaramento não garante anonimização.
- Expiração, pedidos de exclusão, backups, base legal, papéis de controlador/operador e transferência internacional precisam de política final antes de usar dados reais em produção (D-004).
- HTTPS, validação de callbacks, funções não públicas para agendamento e consumo, e trilha mínima de ações de publicação e permissões entram nos testes da implementação.

## Conferência com os requisitos

Revisado em 2026-12-16 para D-010 contra FR-01 a FR-15, NFR-01 a NFR-07 e UC-01 a UC-04. Os módulos e fluxos cobrem acesso/permissões (FR-01–04, FR-12–13), canais e consultas (FR-05), geração e publicação manual/automática (FR-06–11, FR-14–15). Q-01 a Q-09 cobrem os alvos não funcionais e custo/escala. F-01 a F-07 cobrem falhas entre serviços e ações concorrentes.

| Lacuna | Consequência | Tratamento |
|---|---|---|
| Resposta a recomendações do Facebook não documentada pela Meta | Operação real em recomendações pode não existir | Simulador na primeira entrega (D-008); prova com conta autorizada antes de qualquer alegação (spec 02-04). |
| Limites do Supabase Free para funções, fila e Cron não medidos | Automação pode não caber no plano gratuito | Medir na prévia (T-030/T-031); se falhar, nova decisão antes de contratar. |
| Critérios de seleção, tentativas e operações externas de edição/exclusão ainda sem detalhe | Comportamento pode variar nas tarefas | Fechar em 03-06 e 04-02; não inventar disponibilidade da API. |
| Retenção exata, base legal, responsáveis e transferência não fechados | Dados reais não devem ser tratados sem política definida | Fechar com Erick e revisão jurídica antes de operação real. |
| Meta de escala nacional sem volume | Sem previsão de custo ou capacidade | Medir piloto e definir gatilhos antes do teto. |

## Decisões que sustentam o desenho

- D-004 · Retenção e envio reduzido de dados à IA.
- D-006 · Identificadores técnicos em inglês; interface e documentação em pt-BR.
- D-007 · Sem endpoints HTTP públicos de escrita de smoke.
- D-008 · Primeira entrega com avaliações sintéticas e respostas simuladas identificadas.
- D-009 · Integração Meta por adaptador substituível.
- D-010 · Pages + Supabase Auth, PostgreSQL/RLS, Edge Functions, Cron e Queues; IA por adaptador HTTP; nenhum plano pago.
- Histórico: D-001 (substituída por D-008), D-002, D-003 e D-005 (substituídas por D-010).

## Pontos em aberto

| Nº | Ponto | Depende de |
|---|---|---|
| 1 | Rota oficial para responder, editar e apagar respostas a recomendações no Facebook | Meta, conta autorizada |
| 2 | Critérios de seleção, tom, escolha final dos modelos, limite de tentativas e conta da cota do Workers AI | Erick e equipe |
| 3 | Base legal, papéis de tratamento, prazo exato e exclusão em backups | Erick e revisão jurídica |
| 4 | Plano pago após medição no Supabase Free | Nova decisão da pessoa, sem cobrança automática |
| 5 | Domínio, SMTP e monitoração externa | Plano de entrega e custo medido |
