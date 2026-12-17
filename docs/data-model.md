# Modelo de dados

**Projeto:** Mesa10 · **Versão:** 0.1 · **Data:** 2026-11-20

> **Em resumo:** O site guarda comércios, integrantes e permissões, conexões com Google e Facebook, avaliações novas, respostas e a seleção para automação. Toda avaliação, resposta e configuração pertence a um único comércio. Não há importação de avaliações antigas ou de funcionários.

> **Transição D-010:** `supabase/migrations/` porta as sete entidades para PostgreSQL. `members.auth_user_id` referencia `auth.users`; senhas e hashes ficam exclusivamente no Supabase Auth. Um usuário pode ter vínculo distinto em mais de um comércio, mas cada linha de integrante pertence a um único comércio. A leitura pelo navegador exige RLS e permissão; escrita e credenciais de canais ficam no servidor. A migração D1 antiga permanece como histórico da prévia Cloudflare.

## O que é guardado

| Entidade | Conteúdo | Quantidade aproximada |
|---|---|---|
| Comércio | Identificação do estabelecimento. | Não informada. |
| Integrante | Nome, e-mail e vínculo com o comércio. | Não informada. |
| Permissão | Ações concedidas a cada integrante. | Seis por integrante, como proposta atual. |
| Conexão de canal | Vínculo do comércio com Google ou Facebook e estado da conexão. | Até duas por comércio na primeira versão. |
| Avaliação | Avaliação nova após a conexão, origem e vínculo com o comércio. | Não informada. |
| Resposta | Texto gerado ou escrito, vínculo com a avaliação e resultado de publicação. | Não informada. |
| Configuração de automação | Seleção inicial das avaliações que podem receber resposta automática. | Uma configuração por comércio, como dedução inicial. |

## Como se relacionam

```text
Comércio
  ├── integrantes ── permissões
  ├── conexões com Google e Facebook
  ├── avaliações ── respostas
  └── configuração de automação
```

## Comércio

| Campo | Significado | Obrigatório | Regra |
|---|---|---|---|
| Identificador | Distingue um comércio de outro. | Sim | Deduzido para isolamento. |
| Nome | Identifica o estabelecimento no site. | Sim | Consta na descoberta. |

**Ao excluir (04-03):** o encerramento pelo dono (`close_commerce_account`) marca o comércio como `closed`, apaga avaliações, respostas e configuração, desativa a equipe e grava só contagens; o nome vira "Comércio encerrado". **Dados pessoais:** nenhum campo acima necessariamente, mas os dados de dono e equipe são pessoais.

## Integrante e permissões

| Campo | Significado | Obrigatório | Regra |
|---|---|---|---|
| Comércio | Comércio a que a conta pertence. | Sim | Não concede acesso a outro comércio. |
| Nome e e-mail | Identificação e contato da pessoa. | Sim | Citados na descoberta. |
| Papel | Dono, gerente ou funcionário. | Sim | Somente dono administra acessos. |
| Permissões | Ver, escrever, publicar, editar, apagar e configurar respostas automáticas. | Sim | Gerente e funcionário só executam ações concedidas. |

**Ao excluir (04-03):** no encerramento do comércio o vínculo é desativado, sem nome, e-mail nem conta de login; a linha fica para a trilha de acesso. **Dados pessoais:** nome e e-mail. Número de carteirinha não entra.

**Leitura da equipe (03-02):** só o dono ativo lê nomes, e-mails e permissões da equipe; cada integrante ativo lê apenas a própria linha.

**Auditoria de acesso (03-02):** `private.member_access_events` registra convite, entrada, recusa, concessão, retirada, desativação e reativação, com comércio, autor, integrante afetado, permissão e data. Não guarda nome nem e-mail e não é exposta ao navegador. Retenção a definir em 04-03.

## Conexão de canal

| Campo | Significado | Obrigatório | Regra |
|---|---|---|---|
| Comércio e canal | Vincula Google ou Facebook a um único comércio. | Sim | Não pode ser reutilizado para outro comércio sem autorização. |
| Estado da conexão | Situação atual do vínculo. | Sim | `pending`, `connected`, `expired`, `error` ou `disconnected`. |
| Modo | Identifica a simulação inclusive em caso de erro ou expiração. | Sim | `simulated` por padrão em novas conexões ou `real`. |
| Início da conexão | Marco para avaliações publicadas após a ativação (recebidas, se faltar a publicação). | Após ativação | `connected_at`, com fuso e precisão de microssegundos. |
| Última sincronização | Resultado independente do estado da conexão. | Não | `last_sync_at` e `last_sync_status` (`ok` ou `error`). |
| Credencial de acesso | Meio técnico de autorização, se a integração exigir. | A definir | Forma de guarda depende da arquitetura; não registrar segredos em documentos ou logs. |

### Consulta de conexões no onboarding (02-01, 02-03, 03-03)

A tela usa `supabase.rpc('list_channel_connections', { p_commerce_id: commerceId })`. A função exige dono ativo pelo vínculo da sessão (`private.is_commerce_owner`). Outro usuário, comércio inexistente ou vínculo revogado recebe SQLSTATE `42501`. O navegador não acessa a tabela.

A RPC retorna duas linhas, `google` e `facebook`. Cada linha contém `channel`, `status`, `mode` e seis campos anuláveis, `external_account_name`, `connected_at`, `token_expires_at`, `last_sync_at`, `last_sync_status` e `error_code`. Sem vínculo registrado, o canal aparece como `disconnected` e `simulated`, com os demais campos nulos. A consulta não cria vínculos.

Em `pending` ou `disconnected`, a última sincronização continua visível como histórico, mas `error_code` fica nulo para não sugerir correções de uma conexão inativa. Erros sem código reconhecido, inclusive nulos, usam `unknown_error` quando há falha ativa.

O estado `expired` tem prioridade e resulta em `token_expired`. Em erro de conexão ou sincronização, grave em `last_sync_error` um código exato entre `token_expired`, `invalid_token`, `insufficient_scope`, `rate_limited` e `timeout`. Outros valores retornam `unknown_error`. Sem falha, o código é nulo. A resposta omite a referência da credencial e o texto bruto do provedor.

### Conexão simulada pelo dono (03-03, D-008)

`supabase.rpc('connect_simulated_channel', { p_commerce_id, p_channel })` cria o vínculo do canal em modo `simulated` e estado `connected`, com `connected_at = now()`, nome de conta de demonstração e nenhuma credencial. Só o dono ativo pode chamar (`42501` para os demais); canal fora de `google`/`facebook` recebe `22023`. Uma conexão `real` existente nunca é trocada: a chamada recebe `23505` e a linha fica igual. Chamar de novo com o canal já conectado não muda nada, nem o marco. Retomar uma conexão simulada expirada ou com erro mantém o marco e limpa o erro da última leitura; depois de `disconnected`, a nova conexão recebe um novo marco.

Antes de aplicar a migração de modo em uma base com conexões antigas, inventarie as linhas e prepare uma migração específica para classificá-las. O bloco inicial interrompe a aplicação sobre uma tabela populada. Nesse cenário, antes da implantação, adapte o bloco sob revisão para criar a coluna anulável, preencher cada vínculo conforme o inventário, conferir que nenhum modo ficou nulo e só então exigir `NOT NULL` e definir o padrão para novas linhas.

**Ao excluir (04-03):** no encerramento a conexão fica `disconnected`, sem credencial, conta externa nem expiração; as avaliações são apagadas junto. **Dados pessoais:** a credencial pode representar uma conta pessoal; classificação e retenção pendentes.

## Avaliação

| Campo | Significado | Obrigatório | Regra |
|---|---|---|---|
| Comércio e canal | Origem e proprietário da avaliação. | Sim | Sempre consultar pelo comércio autorizado. |
| Origem da avaliação | `reviews.origin` | Sim | A conexão simulada gera `synthetic` e a real gera `live`. A origem é preservada mesmo se a conexão mudar de modo. |
| Identificador externo | Identifica a avaliação na plataforma. | Sim | Deduzido para evitar duplicatas e localizar respostas. |
| Conteúdo | Texto, nota, nome do autor e identificador de autor disponibilizados pelo canal. | Texto e nota, quando fornecidos | O nome e o identificador ficam no sistema para apresentação e reconhecimento de avaliações repetidas; não seguem para a IA. Dados não fornecidos pelo canal não são inventados. |
| Momento de recebimento | Define o corte apenas quando falta o momento de publicação. | Sim | Deduzido do escopo da primeira versão. |

**Ao excluir:** meta de retenção de cerca de três anos; exclusão antecipada ao encerrar a conta do comércio, com prazo operacional, backups e exceções a definir. A resposta publicada no canal de origem não é removida automaticamente por excluir a cópia local. **Dados pessoais:** texto, nome e identificadores do autor podem identificar uma pessoa.

## Resposta

| Campo | Significado | Obrigatório | Regra |
|---|---|---|---|
| Avaliação | Avaliação a que responde. | Sim | Herdará o comércio da avaliação. |
| Texto | Resposta gerada por IA ou escrita/editada por pessoa. | Sim | Não publicar texto vazio (deduzido). |
| Estado | Gerada, publicação pendente, publicada, falha ou resultado incerto. | Sim | Deduzido para não declarar publicação sem confirmação. |
| Identificador externo | Referência da resposta publicada, se o canal fornecer. | Não | Necessário para editar ou apagar externamente quando disponível. |

**Ao excluir:** o dono pode apagar; efeito na plataforma externa depende da integração. Retenção do histórico ainda não definida. **Dados pessoais:** o texto pode mencionar cliente ou integrante.

## Configuração de automação

| Campo | Significado | Obrigatório | Regra |
|---|---|---|---|
| Comércio | Comércio dono da configuração. | Sim | Não afeta outros comércios. |
| Seleção de avaliações | Critérios escolhidos na configuração inicial. | Sim | Opções concretas ainda não definidas. |
| Ativação | Indica se o envio automático está ligado. | Sim | Pode ser administrado pelo dono ou por pessoa delegada. |

**Ao excluir:** interrompe a automação; efeito sobre respostas já publicadas ainda não definido. **Dados pessoais:** nenhum campo previsto, salvo se a seleção futura usar dados do autor.

## Regras entre entidades

- Toda consulta e alteração é limitada ao comércio da conta autenticada.
- Uma avaliação nova de um canal não deve gerar respostas duplicadas após reprocessamento (deduzido).
- Uma resposta só pertence à avaliação do mesmo comércio.
- A seleção automática não amplia as permissões de uma pessoa.

## Dados já existentes

- Avaliações anteriores à conexão e cadastros de funcionários já existentes não serão importados na primeira versão.

## O que não é guardado

- Número de carteirinha, estoque e dados de jornada de funcionários: fora do escopo da primeira versão.
