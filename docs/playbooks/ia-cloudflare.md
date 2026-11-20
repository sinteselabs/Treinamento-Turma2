# Playbook: IA e Cloudflare — Calderón e Lucas

> **Em resumo:** Calderón e Lucas cuidam da geração e validação de respostas, das tarefas assíncronas, dos dados na Cloudflare e dos deploys. Consomem os contratos da aplicação web definidos com Pedro e Sofia.

## Responsabilidades

- Configurar Pages, Python Workers, D1, Queues, Cron, ambientes, CI e deploys dentro da franquia gratuita aprovada.
- Implementar mascaramento de dados, geração com Workers AI, guardrails, tentativas e fallback de modelo.
- Persistir tarefas, reconciliar resultados incertos e impedir publicação duplicada.
- Medir cotas, CPU, latência e falhas; evidenciar limites que impedirem a operação automática.

## Tarefas desta frente

| Tarefa | Spec |
|---|---|
| 01-03 · Base Cloudflare e pipeline | `docs/specs/01-03-cloudflare-base.md` |
| 02-04 · Apoio à prova Facebook | `docs/specs/02-04-facebook-publicacao.md` |
| 04-01 · IA e guardrails | `docs/specs/04-01-ia-guardrails.md` |
| 04-02 · Automação e reconciliação | `docs/specs/04-02-automacao.md` |
| 04-03 · Apoio aos dados e exclusão | `docs/specs/04-03-retencao-exclusao.md` |
| 05-01 e 05-02 · Validação e entrega | `docs/specs/05-01-validacao.md`, `docs/specs/05-02-entrega.md` |

## Antes de começar

1. Ler `.blueprint/state.md`, a spec e as dependências em `docs/plan.md`.
2. Consultar as linhas de adaptadores, migrações, domínio, testes e configuração de deploy em `docs/code-roadmap.md`.
3. Ler D-004/D-005 em `docs/decisions.md`, `docs/data-classification.md` e os contratos da aplicação web em `docs/architecture.md`.

## Ao concluir

1. Registrar resultado, comandos e riscos na spec; atualizar os documentos e o mapa afetados.
2. Obter revisão de outra pessoa e testes automáticos verdes antes de integrar ou publicar.
3. Registrar a sessão em `.blueprint/journal/sessions/`.
4. Repassar a Pedro e Sofia estados de automação, contratos de resposta da API, limites operacionais e falhas visíveis no site.

## Decisões fora desta frente

Contratar plano pago, trocar banco/provedor ou alterar tratamento de dados exige nova decisão. Regras de produto e permissões são definidas em conjunto com Pedro e Sofia antes de alterar a integração.
