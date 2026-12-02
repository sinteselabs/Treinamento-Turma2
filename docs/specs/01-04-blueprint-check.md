# CI documental Blueprint informativo

**Fase:** 1 · Base · **Situação:** não iniciada · **Precisa de:** nenhuma tarefa de aplicação · **Issue:** [#21](https://github.com/sinteselabs/Treinamento-Turma2/issues/21)

## O que faz

Cria `.github/workflows/blueprint-check.yml` para executar a checagem documental Blueprint em cada PR e publicar um resultado legível, inicialmente informativo.

## O que não faz

Não cria pipeline de pytest, testes frontend, tipos, lint, build ou deploy. Não torna a checagem Blueprint obrigatória nesta etapa.

## Concluída quando

- [ ] Um PR de teste aciona o workflow e mostra o resultado de `blueprint check`.
- [ ] Uma falha documental é visível e não bloqueia o merge por enquanto.
- [ ] Comando, versão da ferramenta, permissões mínimas e limites do resultado são documentados; a promoção a obrigatório exige revisão posterior.

## Testes

- Executar o workflow em PR com documentação válida e com falha controlada; verificar conclusão e anotação sem alterar código da aplicação.
- **Linha do plano de testes:** T-024

## Como será construída

- **Abordagem e interface:** Workflow de leitura e checagem de documentos, sem segredos. O escopo de arquivos e a forma de reportar falhas devem ser explícitos.
- **Risco:** Versão da ferramenta ou regras existentes podem falhar; registrar o resultado sem ocultá-lo nem bloquear o trabalho inicial.

## Onde no código

`.github/workflows/blueprint-check.yml` (arquivo exclusivo desta tarefa).

## Origem

Discussão da issue #3 e regra de revisão documental do Blueprint.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
