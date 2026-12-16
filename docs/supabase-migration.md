# Migração para Supabase

Plano de transição aprovado pela decisão D-010. Este arquivo descreve o alvo; o código e a prévia Cloudflare atuais continuam ativos até os PRs de migração serem validados. Não declara publicação real em Google/Meta nem contratação paga.

## Contratos que permanecem

- React/TypeScript, idioma e design system; FR-01 a FR-15 e NFR-01 a NFR-07.
- D-004: dados de autor permanecem locais e são reduzidos antes da IA; retenção e exclusão precisam de política operacional.
- D-008/D-009: Google e Meta usam simuladores identificados na primeira entrega; integração real depende de permissões e prova.
- D-006: identificadores técnicos em inglês, interface e documentação em português.

## Alvo técnico

| Responsabilidade | Alvo | Regra de segurança |
|---|---|---|
| Site | React/TypeScript no Cloudflare Pages | Nenhum segredo no bundle; somente chave publicável. |
| Identidade | Supabase Auth, e-mail/senha e Google | Conta `auth.users` distinta de associação a comércio. Login Google difere da conexão Google Business Profile. |
| Dados | PostgreSQL e API de dados | RLS por comércio e permissão em toda tabela exposta; negar por padrão. |
| Operações privilegiadas | Edge Functions TypeScript | Validar JWT e associação atual; segredo apenas no servidor; chave administrativa exige autorização explícita. |
| Agendamento | Supabase Cron | Executar coleta e reconciliação sem supor atividade do usuário. |
| Fila | Supabase Queues (`pgmq`) | Enfileirar somente ID; consumidor puxa mensagens, processa e remove após sucesso. Estado e idempotência persistidos. |
| IA | Adaptador HTTP substituível | Reduzir PII antes da chamada; tokens no servidor. Workers AI via REST é opção, não requisito de D-010. |

## PRs e dependências

1. **Decisão e contratos (este PR):** registrar D-010, diferenças em relação a D-002/D-003/D-005, riscos de custo, mapa de migração e testes. Nenhum recurso remoto é criado.
2. **Persistência e segurança:** migrações PostgreSQL das sete tabelas, vínculo com `auth.users`, índices, RLS e testes de acesso cruzado. Inventariar dados de prévia antes de descartá-los ou migrá-los. Não transportar `password_hash` para a nova tabela de membros.
3. **Auth e API mínima:** conectar frontend ao Auth, login/logout, sessão, Google e recuperação; funções para ações privilegiadas. Testar revogação, convites e ausência de acesso cruzado. Não reutilizar o OAuth do Google Business Profile como login.
4. **Processamento e deploy:** iniciar Edge Functions com rota de saúde e checagem Deno; depois portar adaptadores sintéticos, Cron/Queues, IA e CI; preparar prévia isolada, rollback e observabilidade. Migrar tráfego só depois dos fluxos ponta a ponta e da revisão por outra pessoa.

As entregas 2–4 podem ser subdivididas em PRs de até aproximadamente 400 linhas ou dez arquivos. PRs dependentes podem ser empilhados e permanecem draft até revisão e pipeline verde. Issues e specs futuras precisam refletir os novos comandos; uma spec antiga concluída permanece como registro histórico da entrega Cloudflare.

## Cotas, operação e decisão de custo

Supabase Free oferece 500 MB de banco por projeto e pode pausar após uma semana de pouca atividade. O envio de e-mail embutido no Auth é limitado a duas mensagens por hora, insuficiente para cadastro e recuperação reais; SMTP precisa ser configurado. Supabase Pro parte de US$ 25/mês. Workers AI, domínio, SMTP e tráfego externo são custos separados. Nenhum plano pago está autorizado por D-010. Não prometer operação automática contínua gratuita. Ver [pesquisa](research.md) para fontes oficiais e data de leitura.

## Evidência pendente

Medir p95/p99, carga, filas, latência, armazenamento e custo no alvo. Validar RLS e funções com dois comércios e as seis permissões. Confirmar cadastros, recuperação, OAuth e SMTP; testar pausa, retomada e rollback. Nada disso foi demonstrado pela antiga prévia Cloudflare.
