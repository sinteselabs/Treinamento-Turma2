# Playbook: aplicação web — Pedro e Sofia

> **Em resumo:** Pedro e Sofia constroem o backend e o frontend do produto, incluindo contas, permissões, conexões, avaliações e respostas. Entregam contratos estáveis para a IA e o processamento de Calderón e Lucas.

**Transição D-010:** a API Python/FastAPI abaixo descreve a prévia histórica. Para o alvo, usar Supabase Auth, PostgreSQL/RLS, operações privilegiadas em Edge Functions TypeScript e o [roteiro de prévia](supabase-preview.md). Não concluir 03-01 só com a tela de login: provar isolamento e cadastro no Supabase hospedado.

## Responsabilidades

- Criar e manter as operações de produto em Edge Functions TypeScript e PostgREST/RLS, a interface React/TypeScript e o uso do design system. Manter a API FastAPI apenas enquanto a prévia anterior estiver ativa.
- Construir contratos e simuladores Google/Meta, identificar o modo sintético e expor estado fiel de cada canal; integração externa fica para validação futura.
- Implementar identidade, isolamento por comércio, permissões, avaliações, respostas, configuração e exclusão local.
- Revisar com a outra frente os contratos de automação e persistência antes de integrar mudanças compartilhadas.

## Tarefas desta frente

| Tarefa | Spec |
|---|---|
| 01-01 · Base da API | `docs/specs/01-01-api-base.md` |
| 01-02 · Base do site | `docs/specs/01-02-site-base.md` |
| 02-01 · Leitura Google | `docs/specs/02-01-google-leitura.md` |
| 02-02 · Publicação Google | `docs/specs/02-02-google-publicacao.md` |
| 02-03 · Leitura Facebook | `docs/specs/02-03-facebook-leitura.md` |
| 02-04 · Publicação Facebook | `docs/specs/02-04-facebook-publicacao.md` |
| 02-05 · Simulador Google | `docs/specs/02-05-google-sintetico.md` |
| 02-06 · Simulador Meta e contrato | `docs/specs/02-06-meta-adaptador.md` |
| 03-01 a 03-06 · Produto web | `docs/plan.md` e specs correspondentes em `docs/specs/` |
| 04-03 · Retenção e exclusão | `docs/specs/04-03-retencao-exclusao.md` |
| 05-01 e 05-02 · Validação e entrega | `docs/specs/05-01-validacao.md`, `docs/specs/05-02-entrega.md` |

## Antes de começar

1. Ler `.blueprint/state.md`, a spec e as dependências em `docs/plan.md`.
2. Consultar as linhas da API, domínio, adaptadores, site, migrações e testes em `docs/code-roadmap.md` que a tarefa tocar.
3. Para canais, ler `docs/architecture.md` e D-008/D-009 em `docs/decisions.md`; o modo sintético deve ser visível e confirmação externa só pode ser declarada após prova com contas reais.

## Ao concluir

1. Registrar resultado, comandos e riscos na spec; atualizar os documentos e o mapa afetados.
2. Obter revisão de outra pessoa e testes automáticos verdes antes de integrar.
3. Registrar a sessão em `.blueprint/journal/sessions/`.
4. Repassar a Calderón e Lucas os contratos de eventos, estados, dados e permissões consumidos pela automação.

## Decisões fora desta frente

Mudanças de stack, hospedagem, política de dados ou custo exigem decisão registrada com Pedro e a equipe. A implementação da IA e dos deploys pertence à outra frente.
