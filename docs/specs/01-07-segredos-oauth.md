# 01-07 · Proteger segredos locais e callbacks OAuth antes da implantação

**Fase:** 1 · Base · **Situação:** planejada · **Precisa de:** 01-06 · **Issue:** [#28](https://github.com/sinteselabs/Treinamento-Turma2/issues/28)

## O que faz

Impede que arquivos locais com credenciais entrem no Git e que parâmetros de callbacks OAuth do Google e da Meta sejam persistidos em logs ou traces do Worker. Complementa a configuração declarativa da 01-06 (PR #27) antes do uso de credenciais e OAuth reais.

## O que não faz

Não implanta recursos Cloudflare, não cria credenciais, não muda o fluxo OAuth da aplicação nem substitui os testes integrados da 01-03, 02-01 e 02-03. A aprovação do PR #27 não depende desta tarefa.

## Concluída quando

- [ ] O .gitignore exclui backend/.env, backend/.env.*, backend/.dev.vars, backend/.dev.vars.* e backend/.wrangler/, preservando backend/.env.example; nenhum arquivo com segredo real está rastreado.
- [ ] A configuração de observabilidade aceita pelo Wrangler usado no projeto impede a persistência de code, state e outros parâmetros das callbacks OAuth em logs e traces. Se a remoção da query string não for suportada, a captura correspondente fica desativada até solução validada.
- [ ] O comportamento é demonstrado com parâmetros fictícios; comandos e resultados ficam registrados na seção de entrega desta spec.

## Ordem e dependências

A proteção do Git deve estar aplicada **antes de criar arquivos locais com segredos reais**. A proteção dos logs deve estar comprovada **antes do primeiro deploy com callbacks OAuth reais**. Uma prévia isolada sem credenciais reais pode avançar na 01-03 enquanto esta tarefa é implementada. A 01-07 não bloqueia o merge declarativo da 01-06.

## Como será construída

- Atualizar .gitignore com regras ancoradas para os arquivos locais do backend e uma exceção explícita para .env.example. Verificar git ls-files para identificar arquivos sensíveis já rastreados; se existirem, remover apenas do índice, preservar cópias locais e tratar eventual exposição.
- Revisar backend/wrangler.jsonc e a versão real do Wrangler para escolher proteção suportada de query strings em observabilidade. Não presumir que um JSONC sintaticamente válido seja aceito pelo Wrangler.
- Atualizar docs/playbooks/ia-cloudflare.md ou o guia pertinente com a forma de configurar e conferir a proteção antes da integração.

## Onde no código

.gitignore, backend/wrangler.jsonc e, se necessário, docs/playbooks/ia-cloudflare.md. A presente entrega é somente a especificação; a implementação ocorrerá em PR próprio da issue #28.

## Testes

**Linha do plano de testes:** T-027 (a executar na implementação).

1. Rodar git check-ignore -v --no-index para backend/.env, backend/.env.preview, backend/.dev.vars, backend/.dev.vars.preview e backend/.wrangler/teste; confirmar que todos são ignorados. Confirmar que git check-ignore --no-index backend/.env.example não encontra regra ativa e que git ls-files não lista segredos reais.
2. Validar a configuração com o schema/CLI do Wrangler efetivamente instalado, nos ambientes relevantes; registrar versão e comando.
3. Em ambiente de teste, enviar callback fictícia com ?code=TESTE&state=TESTE e conferir que os parâmetros não aparecem nos logs/traces persistidos; caso a captura esteja desativada, comprovar essa condição. Nunca usar código OAuth real no teste.

## Origem

Issue #28, revisão do PR #27, D-003, D-004, D-005 e T-026. A 01-03 continua responsável por integração e smoke tests reais.

## Resultado da entrega

**2026-12-07 — planejamento:** esta spec, o vínculo no plano e T-027 foram propostos em PR documental. Nenhuma regra de Git ou configuração de Worker foi alterada nesta entrega. A validação de runtime e o teste de callback permanecem não verificados até a implementação da issue #28.
