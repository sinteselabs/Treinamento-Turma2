# CI documental Blueprint informativo

**Fase:** 1 · Base · **Situação:** em revisão (aguardando validação em PR) · **Precisa de:** nenhuma tarefa de aplicação · **Issue:** [#21](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/21)

## O que faz

Cria `.github/workflows/blueprint-check.yml` para executar a checagem documental Blueprint em cada PR e publicar um resultado legível, inicialmente informativo.

## O que não faz

Não cria pipeline de pytest, testes frontend, tipos, lint, build ou deploy. Não torna a checagem Blueprint obrigatória nesta etapa.

## Concluída quando

- [ ] Um PR de teste aciona o workflow e mostra o resultado de `blueprint check`. *(Não verificado localmente; requer PR real no GitHub.)*
- [ ] Uma falha documental é visível e não bloqueia o merge por enquanto. *(Não verificado localmente; requer PR real no GitHub.)*
- [x] Comando, versão da ferramenta, permissões mínimas e limites do resultado são documentados; a promoção a obrigatório exige revisão posterior.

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

- **Mudanças:**
  - Criado `.github/workflows/blueprint-check.yml` para a tarefa `01-04` (Issue [#21](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/21), verificação `T-024`).
  - Atualizada esta spec com resultados locais, limites e roteiro de validação em PR.
- **Comando e versão fixados:** `npx --yes blueprintlabs@0.4.1 check` em `ubuntu-latest` com `actions/checkout@v4` e `actions/setup-node@v4` (Node.js `22`).
- **Gatilhos e escopo:** disparado em `pull_request` (todo PR) e `workflow_dispatch` (execução manual); lê o repositório inteiro em modo somente leitura (`.blueprint/`, `docs/`, `AGENTS.md` e caminhos referenciados). Não executa `pytest`, testes frontend, tipos, lint, build ou deploy (escopo exclusivo da tarefa `01-03`).
- **Permissões e segurança:** permissões mínimas (`permissions: contents: read`), sem uso de segredos e com log temporário gravado fora da árvore versionada (`${RUNNER_TEMP:-/tmp}/blueprint-check.log`).
- **Caráter informativo e visibilidade de falhas:** o passo de checagem usa `continue-on-error: true`, preserva o código de saída real (`0` sem problemas, `1` problemas documentais, `2` erro de execução), emite anotação `::warning` quando o código é diferente de `0` e publica o relatório completo no `$GITHUB_STEP_SUMMARY` em um passo subsequente com `if: always()`.
- **Promoção a obrigatório:** **não** configurado como check obrigatório nesta etapa. Para promovê-lo após revisão posterior da equipe, será necessário resolver os avisos pendentes, remover `continue-on-error: true` em `.github/workflows/blueprint-check.yml` e adicionar o job como *Required status check* na proteção de branch.
- **Pressupostos, riscos e pontos de revisão:**
  - O runner do GitHub Actions precisa de acesso ao registro npm para baixar `blueprintlabs@0.4.1`.
  - No estado atual do repositório, `blueprintlabs@0.4.1 check` já reporta 1 problema conhecido em `AGENTS.md` (`what the entry file names is there` — `backend/`, `frontend/`, `.claude/skills/`), mantido visível e sem bloquear o trabalho inicial até que as áreas existam ou a entrada seja ajustada.
  - A checagem Blueprint valida consistência documental e referências do projeto, não substituindo verificações da aplicação (`01-03`).
  - **Fora do escopo de arquivos desta entrega (para atualização na integração):** mover a linha `CI documental | .github/workflows/blueprint-check.yml` de `Planejado` para `Áreas existentes` em `docs/code-roadmap.md`.
  - **Não verificado localmente:** acionamento real por `pull_request` no GitHub, renderização do `$GITHUB_STEP_SUMMARY`, exibição da anotação `::warning` e confirmação de que o merge não é bloqueado em PR com falha controlada (`T-024`).

## Como testar

### 1. Verificações executadas localmente

1. **Validação sintática YAML de `.github/workflows/blueprint-check.yml`:**

   ```powershell
   uv run --with pyyaml python -c "import yaml, pathlib; data = yaml.safe_load(pathlib.Path('.github/workflows/blueprint-check.yml').read_text(encoding='utf-8')); print('YAML valid!'); print('Permissions:', data.get('permissions')); print('continue-on-error:', data['jobs']['blueprint-check']['steps'][2].get('continue-on-error'))"
   ```

   **Resultado observado:** `YAML valid!`, `Permissions: {'contents': 'read'}`, `continue-on-error: True` (código de saída `0`).

2. **Execução local da checagem Blueprint (`npx --yes blueprintlabs@0.4.1 check`):**

   ```powershell
   npx --yes blueprintlabs@0.4.1 check
   ```

   **Resultado observado:** código de saída `1` (23 verificações: 19 `ok`, 3 `skipped`, 1 `problem` conhecido em `AGENTS.md`):

   ```text
     ok       the state file has its ten sections
     ok       the steps and their counts agree
     ok       no template placeholder is left in the state
     ok       every document the state names is there
     ok       no ready document carries a leftover of its template
     ok       the links between documents lead somewhere
     ok       the plan's tasks have their specs
     ok       every decision in the state is in the decisions record
     ok       every quality target, failure case and AI feature has a row in the test plan
     ok       every test-plan row that comes from one of them names a task of the plan
     skipped  no anchor in the code names an id the documents do not have (there is no anchor in this project's code yet)
     ok       every task spec comes from an id the documents have
     skipped  a task whose done-when list is complete is anchored in the code (this project does not use anchors yet, so there is nothing to compare a finished task against)
     skipped  nothing in the code or in an open task still serves a replaced decision (the state has no replaced decision)
     ok       the project journal is there, which is where memory goes
     ok       the project journal is there, which is where observability goes
     ok       there is one state file in this project
     problem  what the entry file names is there
              fix: backend/, backend/, frontend/, frontend/, .claude/skills/: the block names it and it is not there
     ok       the repository is prepared for development
     ok       the agents' own files name AGENTS.md
     ok       there is a playbook per role
     ok       there is a code roadmap
     ok       the code roadmap names only paths that exist
   1 problem found
   ```

### 2. Verificação pendente em PR real no GitHub (`T-024` — não verificada localmente)

1. Abrir um Pull Request no GitHub contendo `.github/workflows/blueprint-check.yml`.
2. Conferir na aba **Checks** do PR que o workflow **Blueprint Check (Informativo)** (`Blueprint check (01-04 · T-024 · informativo)`) é executado automaticamente sem alterar código da aplicação.
3. No resumo do job (**Summary**), verificar a tabela de metadados (`01-04`, `#21`, `T-024`, `npx --yes blueprintlabs@0.4.1 check`, `contents: read`) e o bloco **Saída completa** exibindo o resultado real (incluindo o problema conhecido em `AGENTS.md` com aviso `::warning` visível).
4. Confirmar que o job conclui sem bloquear o botão de merge do PR.
5. Quando o repositório estiver sem problemas documentais, repetir a validação em um PR válido (código `0`, sem `::warning`) e em um PR com falha documental controlada temporária (código `1`, `::warning` visível e merge ainda permitido) para encerrar integralmente `T-024`.
