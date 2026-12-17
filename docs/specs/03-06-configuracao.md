# Configuração da automação

**Fase:** 3 · Produto web · **Situação:** integrada (issue #13 fechada) · **Precisa de:** 03-00, 03-09 · **Issue:** [#13](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/13)

## O que faz

Dono ou delegado escolhe critérios das avaliações, tom e ativação automática no onboarding e nas configurações, sobre a gravação e a elegibilidade de 03-09 (D-011). Os critérios concretos são confirmados com Erick aqui.

## O que não faz

Não executa geração nem publicação; isso é 04-02.

## Concluída quando

- [x] Critérios são salvos por comércio e podem ser alterados por autorizado (sobre `save_automation_config` de 03-09; valores padrão finais seguem abertos com Erick).
- [x] Sem permissão, chamada direta é rejeitada (garantido por RLS e `save_automation_config` de 03-09; menu oculta para não autorizados; prova ponta a ponta na prévia pendente).

## Testes

- Unidade: elegibilidade. Integração: D1 e autorização. Ponta a ponta: configuração por dono/delegado.
- **Linhas do plano de testes:** T-012 (automação)

## Como será construída

- **Abordagem e interface:** Parâmetros explícitos e versionados; critérios concretos confirmados com Erick antes da conclusão.
- **Risco:** Critério mal definido pode responder avaliação indevida; testar exemplos limítrofes.

## Onde no código

`frontend/src/` (`AutomationScreen.tsx`, `automation.ts`, `automation.css`, `automation.test.jsx`, `AppShell.tsx`, `ConnectionsScreen.tsx`).

## Origem

FR-11, FR-13, UC-03, D-011.

## Resultado da entrega

Tela **Automação** (`AutomationScreen.tsx`, `automation.ts`, `automation.css`) ligada ao `AppShell.tsx` para dono ou integrante com permissão `configure_automation` (`access.ts`) e linkada a partir de `Primeiros passos` em `ConnectionsScreen.tsx`.

- **Leitura e normalização:** consulta `automation_configs` sob RLS (`loadAutomationConfig`). Distingue a linha inicial `{}` (`"Ainda não configurada — nenhuma avaliação entra até salvar"`) de critérios corrompidos/desconhecidos no servidor (`"Critérios inválidos no servidor — revise e salve novamente"`), mantendo comportamento falha-fechada da 03-09.
- **Edição e gravação (`save_automation_config`):** permite ligar/desligar `enabled`, selecionar notas Google (`1` a `5`), recomendações Facebook (`positive`, `negative`), `include_without_text` e `default_tone` opcional (normalizado para NFC antes da validação `^[A-Za-zÀ-ÖØ-öø-ÿ -]{1,30}$`, com sugestões `cordial`, `formal`, `descontraído`, `acolhedor`, `objetivo` via `datalist`). Envia `p_expected_version` para evitar sobrescrever edições concorrentes (`40001`), mantendo o rascunho em conflito e bloqueando edições/envios durante recarga manual (`runReloadAutomation`).
- **Acessibilidade e wireframe:** usa o cabeçalho único `h1` do `PageHeader` (`aria-labelledby="pagina-titulo"`), associa erro de tom via `aria-invalid`/`aria-describedby` com foco no campo e move o foco para **Carregar configuração atual** em conflito `40001`. Diferença do wireframe (`docs/wireframes.md`): as três opções fixas de seleção ("todas novas / só com comentário / só 4 e 5 estrelas") foram modeladas como combinações de caixas sobre o contrato `selection_criteria_json` da 03-09 enquanto os padrões finais de Erick seguem abertos; o histórico de tentativas depende da 04-02/04-04.
- **Avisos e limites:** alerta quando `enabled = true` sem nenhuma nota ou recomendação marcada; informa que a execução automática chega na tarefa 04-02 e que no modo simulado nada é publicado no Google ou no Facebook (D-008). A trava por comércio (`getAutomationLock`) impede duas gravações simultâneas mesmo ao trocar de aba, enquanto o estado visual dentro da tela ainda depende de permanecer montada (sem `jsdom` para testar hooks no DOM e sem prova no Supabase hospedado).

## Como testar

Em `frontend/`: `npm run test`, `npm run typecheck`, `npm run lint` e `npm run build`. Resultado observado: passaram os 6 arquivos de teste (59 testes, sendo 7 em `src/automation.test.jsx` cobrindo normalização inicial vs inválida, validação de tom com acentos e NFD->NFC, marcação/desmarcação, contratos de leitura/RPC com `p_expected_version`, mapeamento de erros, marcação do formulário com `aria-invalid`/`aria-describedby`, trava na gravação e recarga e falha na releitura), além de `tsc --noEmit`, `eslint` e `vite build`.

**Não verificado nesta entrega:** execução dos hooks com DOM (`jsdom`), teste ponta a ponta (05-03/05-01) e chamada real contra o Supabase de prévia.

## Complemento de UX · 17/12/2026

save_reply_preferences salva o modo manual, assistido ou automático com controle de versão. A prévia de tom usa uma avaliação fictícia. [Testes, resultados e riscos da entrega](../../.blueprint/journal/sessions/2026-12-17-ux-mesa10.md).
