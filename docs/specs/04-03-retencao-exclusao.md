# Retenção e exclusão local

**Fase:** 4 · IA e operação · **Situação:** em andamento (parte de dados) · **Precisa de:** 04-05, 03-08 · **Issue:** [#16](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/16)

## O que faz

Encerramento de conta remove dados locais conforme política aprovada, sobre a expiração agendada de 04-05 (D-011).

## O que não faz

Não remove por padrão resposta já publicada no Google/Facebook.

## Concluída quando

- [ ] Prazo exato e exceções são validados com Erick e revisão jurídica antes de dados reais.
- [ ] Conta encerrada perde acesso e dados locais seguem política de exclusão.
- [ ] Backups/logs têm tratamento documentado.

## Testes

- Integração: encerramento no PostgreSQL descartável (`supabase/tests/close_commerce_account.sql`). Ponta a ponta: encerramento pela tela (fora desta parte).
- **Linhas do plano de testes:** T-005, T-022

## Como será construída

- **Abordagem e interface:** Rotina agendada e trilha mínima, com segregação de dados e documentação de exceções.
- **Risco:** Exclusão incompleta em backup/log ou remoção externa indevida; teste de restauração.

## Onde no código

`supabase/migrations/20261217052000_close_commerce_account.sql`, `supabase/tests/close_commerce_account.sql`.

## Origem

D-004, D-011, Q-09, FR-02.

## Resultado da entrega

Parte de dados da 04-03, sem tela: a RPC que o dono chama para encerrar o comércio.

**Mudanças**

- Migração `20261217052000_close_commerce_account.sql`: `public.close_commerce_account(p_commerce_id)` (só `authenticated`, só o dono ativo; os demais, outro comércio e anônimo recebem `42501` ou `28000`). Numa transação:
  - trava o comércio e as respostas e recusa com `55000` se houver resposta em `publishing`, para não apagar no meio de uma publicação;
  - apaga respostas, avaliações e a configuração de automação do comércio e remove da fila `pgmq` as mensagens dessas respostas (onde `pgmq` existe);
  - desconecta os canais e limpa `credential_ref`, conta externa e expiração do token;
  - desativa toda a equipe (`disabled`, sem `auth_user_id`), troca nome e e-mail por valores neutros e apaga as permissões; a linha fica porque a trilha de acesso a referencia;
  - marca o comércio como `closed`, com `closed_at`, e troca o nome por "Comércio encerrado";
  - grava em `private.account_closures` só contagens (sem nome, e-mail nem texto), e devolve as mesmas contagens.
- Quem encerrou perde o vínculo (`auth_user_id` nulo), então `can_access` nega leitura e uma segunda chamada recebe `42501`. A pessoa pode criar um comércio novo depois.
- Respostas já publicadas no Google ou Facebook continuam nos canais: nada é enviado (D-008, D-009).

**Pressupostos e limites**

- O encerramento é imediato; o estado intermediário `closure_requested` do esquema não é usado.
- Uma resposta em `uncertain_result` é apagada junto: o Mesa10 deixa de poder confirmá-la depois do encerramento.
- **Não trata:** a tela de encerramento (Pedro e Sofia); a exclusão da conta de login no Supabase Auth (precisa de Edge Function com chave de serviço; a linha de integrante já não a referencia); `private.member_access_events` (mantida como trilha sem dados pessoais); backups e logs.
- **Backups e logs (a documentar com Erick):** um backup anterior ao encerramento volta a conter os dados. Depois de restaurar um backup é preciso encerrar de novo as contas já encerradas (guardar a lista fora do banco); logs do Supabase (Auth, API) podem conter e-mails e seguem a retenção do plano. O prazo exato e as exceções legais continuam dependendo de Erick e de revisão jurídica antes de dados reais.

**Pontos de revisão**

- Trocar o nome do comércio e dos integrantes por texto neutro em vez de apagar as linhas (necessário por causa das chaves estrangeiras e da trilha).
- Recusar o encerramento durante `publishing` em vez de esperar.

## Como testar

- `supabase/tests/close_commerce_account.sql` cobre: privilégios (anônimo sem execução, trilha sem leitura pelo cliente), recusa para anônimo, sem sessão, integrante, dono de outro comércio e id nulo; recusa com `55000` sem alterar nada; encerramento (contagens, dados apagados, canal desconectado e limpo, equipe anonimizada, comércio `closed`, trilha só com contagens); outro comércio intacto; sem acesso e sem nova chamada depois.
- **Observado:** o teste passou em PGlite (PostgreSQL 17 em WASM, com os helpers `pg_temp` trocados por um schema comum). Quatro mutações do código (não anonimizar a equipe, não apagar a configuração, remover a checagem de dono, remover a recusa em `publishing`) fizeram o teste falhar.
- **Não verificado:** PostgreSQL real e a limpeza da fila `pgmq` (só o job PostgreSQL do CI e a prévia comprovam); a tela; a exclusão da conta de login; o tratamento de backups e logs.
