# 04-03 · Encerramento de conta, parte de dados

Foi criada a RPC `public.close_commerce_account`, que o dono usa para encerrar o comércio: desativa a equipe, desconecta os canais, apaga avaliações, respostas e configuração, retira da fila as mensagens dessas respostas e grava só contagens. Respostas já publicadas nos canais não são tocadas.

O teste `supabase/tests/close_commerce_account.sql` passou em PGlite e falhou nas quatro mutações tentadas. Não há PostgreSQL local, então o job PostgreSQL do CI é a verificação oficial; a limpeza da fila `pgmq` só se comprova na prévia.

Ficam para depois: a tela de encerramento, a exclusão da conta de login no Supabase Auth, o tratamento de backups e logs e o prazo final com Erick e revisão jurídica.
