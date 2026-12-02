# Configuração declarativa Cloudflare

**Fase:** 1 · Base · **Situação:** não iniciada · **Precisa de:** nenhuma tarefa de aplicação · **Issue:** [#23](https://github.com/sinteselabs/Treinamento-Turma2/issues/23)

## O que faz

Cria `backend/wrangler.jsonc` e `backend/.env.example` com configuração declarativa de D1, Queues, Cron e Workers AI para o piloto Cloudflare Free.

## O que não faz

Não implanta Pages/Worker, não cria recursos reais, não roda smoke tests integrados e não contrata plano pago. Essas verificações de implantação ficam em 01-03.

## Concluída quando

- [ ] Bindings de D1, produtor/consumidor de Queues, Cron e Workers AI e separação entre prévia/piloto estão descritos.
- [ ] O exemplo de ambiente contém somente nomes e valores fictícios seguros; IDs reais e segredos ficam fora do Git.
- [ ] A configuração passa validação estática e documenta parâmetros que só podem ser preenchidos ao provisionar recursos reais.

## Testes

- Validar a sintaxe/configuração declarativa sem exigir contas ou recursos pagos; revisar ausência de credenciais reais.
- **Linha do plano de testes:** T-026

## Como será construída

- **Abordagem e interface:** Usar nomes de binding estáveis para a integração futura, com valores por ambiente e placeholders claros.
- **Risco:** O conjunto exato de opções do Wrangler e os limites Free devem ser conferidos na implementação; não tratar configuração estática como prova de execução.

## Onde no código

`backend/wrangler.jsonc` e `backend/.env.example` (arquivos exclusivos desta tarefa).

## Origem

D-003, D-005 e discussão da issue #3.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
