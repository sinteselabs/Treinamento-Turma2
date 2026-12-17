# Validação da primeira versão

**Fase:** 5 · Entrega · **Situação:** não iniciada · **Precisa de:** 03-03, 04-03, 05-03 · **Issue:** [#17](https://github.com/Erick-wilding675/Treinamento-Turma2/issues/17)

## O que faz

Executa segurança, acessibilidade, desempenho, carga, privacidade e fluxo automático sintético em ambos os canais.

## O que não faz

Não declara integração ou publicação externa como comprovada por simulação; D-008 substitui D-001 no aceite desta entrega.

## Concluída quando

- [ ] T-001 é comprovado nos simuladores Google e Meta com indicação visível de dados sintéticos.
- [ ] Testes de permissões, falhas, acessibilidade e desempenho passam.
- [ ] Consumo gratuito é medido e limites impedem afirmar capacidade não demonstrada.
- [ ] NFR-02 (WCAG 2.2 AA), NFR-03 (360 px e as duas últimas versões de Chrome, Edge, Firefox e Safari), NFR-04 (lista em até 3 s), NFR-05 (sugestão da IA em até 20 s, sem perder o texto) e NFR-06 (HTTPS e bloqueio no servidor) têm evidência registrada.

## Testes

- Integração e ponta a ponta: T-001 a T-023; carga e testes manuais de acessibilidade.
- **Linhas do plano de testes:** T-001, T-015, T-016, T-017, T-018, T-021

## Como será construída

- **Abordagem e interface:** Automatizar regressões e registrar evidências das contas de teste sem segredos.
- **Risco:** aprovação Meta, rota de escrita e limites Free continuam sem prova externa; reportar os limites sem afirmar capacidade real.

## Onde no código

frontend/, backend/app/, tests/, configuração de deploy (áreas planejadas).

## Origem

D-002 a D-009 (D-008 substitui D-001), FR-01 a FR-15, NFR-01 a NFR-07.

## Resultado da entrega

A preencher na entrega com mudanças, pressupostos, limites e pontos de revisão.

## Como testar

A preencher na entrega com comandos executados e resultado observado.
