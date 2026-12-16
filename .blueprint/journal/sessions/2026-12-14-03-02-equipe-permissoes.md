# Sessão 2026-12-14 · 03-02 equipe e permissões

- **Branch:** feat/03-02-convites-permissoes
- **Status:** em revisão
- **Taking:** 03-02 · Convites e seis permissões independentes (#9)

## Pedido

Fazer a 03-02 sobre a base Supabase de D-010, enquanto a prova hospedada de 03-01 aguarda o projeto de prévia.

## Feito

Migração com convite, aceite por e-mail confirmado, concessão e retirada de cada permissão, desativação e auditoria de acesso; testes SQL no CI e no roteiro local. Testado em PostgreSQL 17 e 18 descartável, também com a migração do PR #59. Revisão independente aprovou com ajustes; os três (conteúdo da auditoria testado, comentário da trava, privilégios padrão do Supabase no fixture) foram feitos.

**2026-12-16:** rebase sobre a main com o #59 (laço de migrações mantido). Atendida a revisão da Sofia: aceite e recusa por convite e equipe visível só ao dono, decididos pelo Pedro; testes ampliados para dois convites do mesmo e-mail, recusa, repetição e leitura por dono, integrante, convidado e outro comércio.

## Em aberto

Tela de equipe (03-03), envio de convite por e-mail (SMTP), prova no Supabase hospedado e exclusão da auditoria em 04-03.
