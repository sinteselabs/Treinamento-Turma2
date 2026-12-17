# Sugestão de resposta da IA sob demanda

**Fase:** 3 · Produto web · **Situação:** não iniciada · **Precisa de:** 03-05, 04-01 · **Issue:** [#111](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/111)

## O que faz

Na tela de resposta de uma avaliação, quem tem a permissão de escrever escolhe o tom e pede à IA uma sugestão. O texto sugerido entra no campo de resposta, onde a pessoa pode editar antes de enviar pelo fluxo da 03-05. Usa o adaptador da 04-01 (`supabase/functions/_shared/ai/`), que já mascara dados pessoais (D-004), valida a resposta e usa fallback.

## O que não faz

Não publica nem grava resposta: o envio continua pelas funções da 03-08. Não muda a automação (04-02) e não escolhe os modelos de IA. Essa escolha é da equipe de IA (04-01).

## Concluída quando

- [ ] Uma Edge Function com JWT verificado recusa no servidor quem não tem a permissão de escrever no comércio da avaliação, e quem pede para avaliação de outro comércio.
- [ ] A tela mostra "Gerar resposta com IA" e "Tom da resposta", como no wireframe de Avaliações (03-00). A sugestão entra no campo sem apagar nada sem aviso.
- [ ] Em falha, tempo esgotado ou resposta reprovada pelas validações, a tela mostra o motivo e mantém o texto que já estava no campo (NFR-05).
- [ ] O modo simulado continua identificado (D-008): a sugestão nunca é apresentada como publicada.

## Testes

- Unidade: a função com IA falsa, cobrindo sucesso, falha, tempo esgotado, fallback, sem permissão e outro comércio. A tela cobre o botão, o tom, a trava contra clique duplo e o texto preservado na falha.
- Prévia: p95 de até 20 s com a IA real (NFR-05), depois que os modelos forem escolhidos.
- **Linhas do plano de testes:** T-032

## Como será construída

- **Abordagem e interface:** duas entregas. (1) Edge Function `reply-suggestion`: recebe `review_id` e o tom, confere sessão, vínculo e `write_responses` no servidor, lê a avaliação sob RLS, chama o adaptador da 04-01 e devolve só o texto sugerido. (2) A tela da 03-05 ganha o botão e o tom, com a mesma trava e as mesmas mensagens de status das outras ações.
- **Risco:** o custo e a cota do Workers AI (D-005 e D-010: sem plano pago). Limitar as chamadas por pessoa e medir na prévia. O texto da avaliação passa pela redução de PII antes da IA (D-004).

## Onde no código

`supabase/functions/reply-suggestion/` (nova), `supabase/functions/_shared/ai/` (reuso), `frontend/src/ReviewResponsePanel.tsx` e `frontend/src/responses.ts`.

## Origem

FR-06, NFR-05, D-004, D-008, D-010, UC-04, auditoria de 2026-12-17 (o requisito não tinha tarefa).
