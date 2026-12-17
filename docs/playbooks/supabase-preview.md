# Preparar a prévia Supabase (D-010)

**Estado em 2026-12-16:** projeto Free isolado `mesa10-preview` criado na organização `pedro`, região São Paulo, ref `luopzvbadrgtnpbgtgdu`. A função pública `health` foi publicada e testada remotamente; o frontend local alcançou a API com a chave publicável. O acesso anônimo a comércios, membros e avaliações foi recusado. As seis versões de migração constam no histórico remoto. Duas contas sintéticas confirmadas já exercitaram a leitura e a escrita cruzadas na prévia. A prévia Cloudflare existente continua ativa. Pedro/Sofia validam Auth e comércio; Calderón/Lucas aplicam migrações e observabilidade. A revisão da função ocorreu no PR #57.

## 1. Criar o ambiente isolado

1. Criar **um projeto Free exclusivo de prévia** na organização escolhida pela equipe. Guardar Project ID/ref, URL e senha do banco em gerenciador de segredos. Não criar projeto de produção por este roteiro.
2. Conferir no painel a franquia e a possibilidade de pausa por inatividade. Não prometer execução contínua gratuita. Confirmar que o banco está vazio de dados de clientes.
3. A CLI está nas dependências de desenvolvimento de `frontend/`. Nessa pasta, executar `npm ci` e `npx supabase login` em terminal próprio. Voltar à raiz e executar `npx --prefix frontend supabase link --project-ref luopzvbadrgtnpbgtgdu` após confirmar o destino. A pasta `supabase/` já existe. Manter tokens e senhas fora do chat e do Git.

## 2. Aplicar a base de dados

1. Conferir a ordem e o diff dos arquivos de `supabase/migrations/`, começando pelo esquema, RLS e `create_commerce`. O script `supabase/tests/bootstrap.sql` **é só para banco descartável** e não deve ser aplicado no projeto hospedado.
2. Rodar `supabase/tests/run-local.ps1` com PostgreSQL 18 CLI para repetir os testes locais. No CI, conferir o job `PostgreSQL · schema, RLS & onboarding` da revisão integrada.
3. Comparar primeiro as migrações locais e remotas. Se já houver tabelas, verificar divergências e pedir aprovação antes de registrar uma linha de base com `db pull`. Antes de aplicar mudanças, revisar a simulação com `npx --prefix frontend supabase db push --dry-run --remote` e obter aprovação. Depois inspecionar tabelas, RLS, políticas e função no painel. Os testes locais usam um `auth.users` simplificado; por isso a compatibilidade com Supabase real ainda precisa ser provada.

## 3. Configurar Auth e e-mail

1. Em **Authentication → Providers → Email**, manter confirmação de e-mail habilitada. Testar cadastro, confirmação, login, recuperação, expiração e logout com contas de prévia. O cadastro do comércio exige e-mail confirmado.
2. Em **Authentication → URL Configuration**, definir o Site URL da prévia e incluir explicitamente a URL local de desenvolvimento e a URL de prévia em Redirect URLs. O frontend usa `window.location.origin` como destino; cada origem usada deve estar na lista permitida.
3. Para login Google, criar cliente OAuth web no Google Auth Platform. Registrar a origem do site e o **callback de Supabase Auth exibido pelo painel** como URI de redirecionamento no Google. Guardar Client ID e Client Secret no provedor Google do Supabase; esse fluxo é diferente da conexão Google Business Profile do comércio.
4. O serviço de e-mail embutido do Supabase envia só a endereços autorizados da equipe e tem limite atual de **2 mensagens/hora**. Para testar cadastro/recuperação com outras contas ou operar além disso, configurar SMTP próprio ou Send Email hook, revisar limites e custos e repetir os testes. Não desabilitar confirmação de e-mail para contornar o limite.

## 4. Ligar frontend e Edge Function

1. Copiar `frontend/.env.example` para `frontend/.env.local` e preencher **somente** Project URL e chave publicável (`sb_publishable_...`). Nunca usar secret key ou `service_role` no `VITE_*` ou no navegador.
2. Para a prévia Cloudflare publicada pelo workflow existente, configurar as variáveis **não secretas** `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` no GitHub Environment `preview`. O build Vite ocorre no GitHub Actions; variáveis configuradas só no painel Cloudflare não entram no bundle. Se ambas estiverem vazias, a tela continua no modo anterior, sem Auth.
3. A função `health` foi publicada em 2026-12-16 pelo editor do painel a partir do código versionado em `supabase/functions/health/index.ts`, pois a CLI local não estava autenticada. A configuração da função no painel foi ajustada para `verify_jwt=false`, conforme `supabase/config.toml`. GET público em `https://luopzvbadrgtnpbgtgdu.supabase.co/functions/v1/health` retornou 200 e `{"status":"ok"}` sem credencial; POST pelo teste do painel retornou 405, com ambos nos logs. Para novos deploys, autenticar a CLI e executar `supabase functions deploy health --remote=<PROJECT_REF>`; conferir novamente código, configuração e respostas. Funções com dados de usuário devem exigir JWT e autorização.
4. Conferir no bundle publicado que só aparecem URL e chave publicável. Não publicar segredos de banco, Google, SMTP ou integrações de canal.

## 5. Prova e retorno

- Com duas contas e dois comércios, provar que cada conta vê apenas seu comércio e não consegue consultar o outro por ID ou RPC. Repetir após revogação. Testar e-mail/senha, Google e recuperação no navegador; registrar resultados em T-019, T-029 e T-031.
- Medir p95/p99 de login, lista e função no projeto real; registrar cotas, falhas de e-mail, pausa e custo observado. Testes locais e CI não substituem essa prova.
- Não transferir dados ou tráfego da prévia anterior antes de inventário, plano de retorno e revisão. Em falha, manter o deploy anterior Cloudflare e corrigir a prévia Supabase; não apagar dados ou projeto automaticamente.

**Fontes oficiais consultadas em 2026-12-14:** [migrações](https://supabase.com/docs/guides/local-development/database-migrations), [deploy de funções](https://supabase.com/docs/guides/functions/deploy), [URLs de retorno](https://supabase.com/docs/guides/auth/redirect-urls), [login Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [testes de Auth](https://supabase.com/docs/guides/auth/testing-auth-flows).

## 6. Validar a #8 com duas contas de teste

**Sem acesso remoto.** Em `frontend/`, execute `npm run test -- scripts/preview-access.test.js src/AuthPanel.test.jsx`. As respostas HTTP, as operações administrativas e o tempo de espera são simulados.

**Somente após autorização para escrever e limpar a prévia.** A execução a seguir cria duas contas confirmadas sem enviar e-mail. Cada conta cria um comércio pela RPC do produto. A CLI insere uma conexão simulada e uma avaliação por comércio. A chave administrativa é usada pelo processo Node para gerenciar as contas. As consultas de isolamento usam apenas a chave publicável e a sessão de cada usuário.

1. Confirme o destino `mesa10-preview` e o acesso da CLI ao banco. O script fixa a referência `luopzvbadrgtnpbgtgdu`. Requer Node 20.19 ou 22.12+, dependências instaladas e as variáveis públicas em `frontend/.env.local`.
2. Para a execução autorizada, o responsável adiciona `SUPABASE_SECRET_KEY` em `supabase/.env` usando o [painel de chaves da prévia](https://supabase.com/dashboard/project/luopzvbadrgtnpbgtgdu/settings/api-keys). Nunca usar prefixo `VITE_` nessa chave. Não compartilhar a chave nem versionar os arquivos de ambiente.
3. Em `frontend/`, executar `npm run test:preview -- --confirm-preview`. Reservar o prazo de validade de uma sessão mais 65 segundos. A sessão A encerra e tenta renovar novamente. A sessão B aguarda o vencimento sem renovar. O script testa acesso próprio e cruzado a comércios, avaliações e RPC nos dois sentidos.
4. No modo temporário, conferir a saída de expiração e limpeza e o código de saída zero. Uma falha ou interrupção controlada tenta limpar ambas as contas. Se o processo for encerrado à força, a rede falhar ou houver aviso de limpeza incompleta, conferir os marcadores sintéticos impressos antes da criação. Nunca apagar por prefixo ou por data. Remover a chave de teste do ambiente quando não for mais necessária.

Esse teste de API não comprova envio de e-mail, login Google nem troca de perfis na interface. Verificar a interface separadamente conforme a spec 03-01.


### Manter as contas para as próximas tarefas

Com autorização para preservar os dados, executar `npm run test:preview -- --confirm-preview --keep-accounts` em vez do comando do passo 3. O teste preserva as contas, os dois comércios, as conexões simuladas e as avaliações, inclusive se a validação falhar. Não há alteração de senha de conta existente.

Antes da primeira criação, o executor reserva `~/.local/state/mesa10/preview-accounts.json` fora do repositório, com acesso apenas para o usuário local no Linux. O arquivo contém e-mail e senha de cada conta em texto simples. Não anexar ao PR nem compartilhar pelo chat. Guardar as credenciais em gerenciador seguro. A existência do arquivo bloqueia uma nova criação na mesma máquina. Em caso de interrupção, conferir os marcadores antes de prosseguir, pois o arquivo pode conter dados de uma conta ainda não criada.

Para testar a interface, iniciar `npm run dev` e entrar com cada conta em um perfil de navegador diferente. Conferir se cada conta vê somente o próprio comércio. O teste de API não substitui essa etapa.
