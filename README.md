# Mesa10

Site para pequenos e médios comércios receberem as avaliações novas do Google e do Facebook e responderem com apoio de IA, com o dono no controle da equipe e das permissões.

> **Primeira entrega:** as avaliações são sintéticas e as respostas são publicadas num simulador, sempre identificadas como simuladas (D-008). A integração real com Google e Meta fica atrás de um adaptador substituível (D-009).

**Prévia:** https://mesa10-preview.lucasmalinski.dev (acesso restrito à equipe)

## O que faz

- **Dono:** cria a conta, cadastra o comércio, conecta os canais, convida a equipe e liga, para cada pessoa, seis permissões independentes.
- **Equipe:** vê só o que foi liberado. O servidor recusa o que a tela não mostra.
- **Automação:** o Cron busca avaliações novas, mascara os dados pessoais, gera a resposta com IA, passa por travas e publica. Se algo falhar, a avaliação fica pendente e nada é publicado.

## Arquitetura

| Camada | Tecnologia |
|---|---|
| Site | React + TypeScript no Cloudflare Pages |
| Login, banco e regras | Supabase Auth, PostgreSQL com RLS |
| Processamento | Supabase Edge Functions, Cron e fila `pgmq` |
| IA | Workers AI (Mistral, com Llama como reserva) |
| Canais | Adaptadores simulados de Google e Meta |

Tudo roda em planos gratuitos (D-010). A regra de permissão mora no banco, e a tela é só conveniência.

## Números

- 34 de 34 avaliações da prévia respondidas e publicadas sem intervenção.
- IA no produto: 34 de 35 respostas aprovadas pelas travas, em cerca de 1,1 s cada.
- 31 tarefas em 5 fases, cada uma com spec, issue e teste (T-001 a T-031).

## Rodar local

```powershell
cd frontend; npm install; npm run dev          # site (copie .env.example para .env)
powershell -File supabase/tests/run-local.ps1   # testes de banco e RLS (PostgreSQL 17)
```

## Documentos

Requisitos, casos de uso, arquitetura e decisões estão em [`docs/`](docs/). Plano e specs em [`docs/plan.md`](docs/plan.md) e [`docs/specs/`](docs/specs/).

## Equipe

Pedro Mello e Sofia Brito (produto) · Pedro Calderón e Lucas Malinski (IA e infraestrutura)
