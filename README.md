# Mesa10

[![CI](https://github.com/Erick-wilding675/Treinamento-Turma2/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Erick-wilding675/Treinamento-Turma2/actions/workflows/ci.yml)
[![Deploy da prévia](https://github.com/Erick-wilding675/Treinamento-Turma2/actions/workflows/deploy-preview.yml/badge.svg?branch=main)](https://github.com/Erick-wilding675/Treinamento-Turma2/actions/workflows/deploy-preview.yml)
![API da prévia](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fluopzvbadrgtnpbgtgdu.supabase.co%2Ffunctions%2Fv1%2Fhealth&query=%24.status&label=API%20da%20pr%C3%A9via)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-3ecf8e)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Pages%20%2B%20Workers%20AI-f38020)
![React](https://img.shields.io/badge/React-TypeScript-61dafb)

Plataforma para pequenos e médios comércios receberem as avaliações novas do Google e do Facebook e responderem com apoio de IA, com o dono no controle da equipe e das permissões.

> **Primeira entrega:** as avaliações são sintéticas e as respostas são publicadas num simulador, sempre identificadas como simuladas (D-008). A integração real com Google e Meta fica atrás de um adaptador substituível (D-009).

**Prévia:** https://mesa10-preview.lucasmalinski.dev (acesso restrito à equipe)

## Funcionalidades

**Conta e equipe**
- Login por e-mail e senha ou Google, com confirmação de e-mail e recuperação de senha.
- Onboarding em 4 etapas: cadastrar o comércio, conectar o Google, conectar o Facebook e definir as regras da IA.
- O dono convida gerentes e funcionários e liga seis permissões independentes: ver, escrever, publicar, editar, apagar e configurar a automação.
- Quem não tem permissão não vê o menu e também não consegue chamar a função direto: o servidor recusa.

**Avaliações e respostas**
- Caixa de entrada com Google e Facebook juntos, com filtros por canal, nota e estado e com paginação.
- Sugestão de resposta por IA com escolha de tom, editável antes de enviar.
- Resposta manual com controle de versão: se duas pessoas editam ao mesmo tempo, a segunda recebe um aviso de conflito.
- Tela de Conexões com o estado de cada canal: conectado (simulado), autorização expirada ou erro.

**Automação**
- O dono escolhe quais notas entram, se avaliações sem texto recebem resposta e o tom da marca.
- O Cron busca avaliações novas, a IA responde e o resultado é publicado no canal simulado, sem ninguém clicar.
- Antes de publicar, travas checam formato, regras e conteúdo. Se nada passar, a avaliação fica pendente e nada é publicado.

**Privacidade**
- Nome e ID do autor nunca vão para a IA, e dados pessoais no texto são mascarados antes (D-004).
- Os dados expiram após cerca de 3 anos.
- Ao encerrar a conta, as avaliações, as respostas e a configuração do comércio são apagadas.

## Arquitetura

```text
Navegador ──> Cloudflare Pages (React/TypeScript, só a chave publicável)
   ├──> Supabase Auth          login, sessão, Google
   ├──> PostgreSQL + RLS       leitura isolada por comércio; escrita só por RPC
   └──> Edge Functions         ações privilegiadas com JWT validado

Supabase Cron ──> agendador ──> coleta nos adaptadores Google/Meta ──> fila pgmq (só o ID)
fila ──> consumidor ──> mascaramento ──> Workers AI ──> travas ──> canal simulado ──> PostgreSQL
```

| Camada | Tecnologia | Papel |
|---|---|---|
| Site | React + TypeScript no Cloudflare Pages | Telas, onboarding e design system próprio |
| Identidade | Supabase Auth | Contas, sessão, e-mail/senha e Google |
| Dados e regras | PostgreSQL com RLS | Toda tabela isolada por `commerce_id`; escrita por RPC que valida vínculo e permissão |
| Processamento | Edge Functions, Cron e fila `pgmq` | Coleta, geração, publicação e reconciliação |
| IA | Workers AI | Mistral como modelo principal e Llama como reserva, atrás de um adaptador HTTP |
| Canais | Adaptadores Google e Meta | Simuladores hoje; a API real entra no mesmo contrato (D-009) |

**Decisões principais**
- **Segurança no banco:** a regra de permissão mora na RLS e nas RPCs, não na tela. Testes SQL no CI provam que um comércio nunca enxerga dados de outro.
- **Fila resiliente:** a mensagem leva só o ID da resposta. O consumidor reserva o registro, publica uma vez e só tira a mensagem da fila depois de gravar o estado. Isso evita resposta duplicada.
- **Custo zero:** tudo roda nos planos gratuitos (D-010). O backend FastAPI no Workers foi trocado pelo Supabase depois de medirmos o limite de CPU do plano gratuito.

**Estados de uma resposta:** `pending → generating → validating → ready → publishing → published`, com `blocked` quando as travas reprovam e `uncertain_result` quando o canal não confirma.

**Qualidade:** cada PR roda os testes do site (Vitest), os de tipos e lint, os do banco (PostgreSQL 17 com RLS), o check Deno das Edge Functions e os de ponta a ponta com acessibilidade (Playwright e axe). Todo merge na `main` publica na prévia.

## Números

- 34 de 34 avaliações da prévia respondidas e publicadas sem intervenção.
- IA no produto: 34 de 35 respostas aprovadas pelas travas, em cerca de 1,1 s cada.
- 31 tarefas em 5 fases, cada uma com spec, issue e teste (T-001 a T-031).

## Rodar local

```sh
cd frontend
cp .env.example .env    # URL e chave publicável do Supabase
npm install
npm run dev             # site
npm run test            # testes do site
```

Os testes de banco (RLS e permissões) e das Edge Functions rodam no CI a cada PR.

## Documentos

Requisitos, casos de uso, arquitetura e decisões estão em [`docs/`](docs/). Plano e specs em [`docs/plan.md`](docs/plan.md) e [`docs/specs/`](docs/specs/).

## Equipe

Pedro Mello e Sofia Brito (produto) · Pedro Calderón e Lucas Malinski (IA e infraestrutura)
