# Manutenção · links do repositório após transferência

**Data:** 2026-12-13

**Issue:** [#46](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/46)

**Branch:** `codex/fix-github-repository-links`

## Contexto

O repositório passou a `Erick-wilding675/Treinamento-Turma2`. Links antigos em documentos, specs, diário e no resumo do workflow Blueprint apontavam para o proprietário anterior.

## Trabalho

- Atualizadas 54 referências rastreadas em 28 arquivos, mantendo os números de issues e PRs.
- O `origin` do checkout principal foi corrigido para `https://github.com/Erick-wilding675/Treinamento-Turma2.git`. O GitHub CLI confirmou acesso ao repositório privado fora do isolamento da sessão.

## Validação e limites

- Busca literal pelo caminho anterior: nenhuma ocorrência em arquivos rastreados após a substituição.
- `git diff --check origin/main...HEAD`: passou após a correção dos espaços finais deste registro.
- `npx --yes blueprintlabs@0.4.1 check`: 2 problemas preexistentes na base desta branch. O `AGENTS.md` cita `.claude/skills/`, que não existe; `docs/code-roadmap.md` contém uma referência `0001_init.sql` que o check não resolve. A checagem continua informativa pela tarefa 01-04.
- Testes da aplicação não foram executados localmente: a mudança é de URLs documentais e do texto de resumo do workflow. Os jobs de PR precisam passar antes do merge.
- Esta manutenção não altera o escopo das tarefas nem comprova os resultados históricos descritos nas specs. Revisão por outra pessoa é necessária antes do merge.

## PR e integração

- [PR #47](https://github.com/Erick-wilding675/Treinamento-Turma2/pull/47) aberta em rascunho; revisão solicitada a Sofia (`soficb14`). Backend, frontend e Blueprint passaram no primeiro head publicado. Conferir novamente após este registro final.
- A [PR #43](https://github.com/Erick-wilding675/Treinamento-Turma2/pull/43) também altera o plano e specs de canais. Antes de integrá-la, incorporar o proprietário novo nos links que ela acrescenta ou modifica e executar os checks sobre o head atualizado, para evitar regressão após o merge de #47.
