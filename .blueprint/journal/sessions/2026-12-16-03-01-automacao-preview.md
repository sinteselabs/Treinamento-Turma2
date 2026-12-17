# 03-01 · Preparação da prova de isolamento da #8

- Branch local baseada em `chore/03-01-supabase-preview`, que contém a CLI. A verificação de leitura encontrou um usuário confirmado e um comércio na prévia.
- Preparado teste de API com duas sessões, renovação, saída, vencimento, tentativas de acesso cruzado e limpeza por marcador. A execução hospedada exige confirmação explícita e não foi realizada.
- Passaram 50 testes do frontend, tipos, lint e build. A simulação cobre vazamento na direção inversa, escrita indevida, token aceito após expiração, falha de preparação, interrupção e falha na limpeza. SQL de preparação e remoção conferido em PostgreSQL 16 local descartável com as migrações do projeto.
- A #8 permanece aberta até confirmar o fluxo hospedado, a interface e os critérios comuns do plano.
- Blueprint informativo com as duas pendências anteriores sobre decisões substituídas e caminhos do mapa.

## Execução autorizada com dados mantidos

- A equipe autorizou duas contas reutilizáveis. A CLI forneceu a chave administrativa em memória. As credenciais sintéticas ficaram em arquivo local privado fora do Git. Não foram feitas migrações ou alterações de configuração.
- O modo de preservação passou nos testes locais. Foram 53 testes do frontend, tipos, lint e build. O Blueprint informativo ainda aponta decisões substituídas.
- A API confirmou login, renovação, cadastro e isolamento bilateral por IDs e RPC. Logout e recusa de renovação passaram. O Chromium confirmou recarga, perfis separados e troca de conta. A prévia passou de um para três comércios, com duas avaliações sintéticas. Expiração real em acompanhamento.

## Revisão de compatibilidade do PR #87

- O executor chama a entrada JavaScript local do Supabase pelo executável do Node, sem depender de supabase.cmd no Windows. O teste offline verifica o subprocesso, a passagem de SQL como argumento único e a exclusão da chave administrativa.
- Em Linux, passaram os 54 testes, tipos, lint, build, a versão da CLI e uma consulta de leitura SELECT 1. Windows nativo segue sem verificação.
