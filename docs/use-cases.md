# Casos de uso

**Projeto:** Mesa10 · **Versão:** 0.1 · **Data:** 2026-11-20

> **Em resumo:** As jornadas críticas são separar dados entre comércios, conceder permissões, receber avaliações de Google e Facebook e produzir respostas com IA. A equipe quer publicação automática sem revisão prévia, condicionada ao suporte das plataformas. O dono pode editar e apagar respostas e delegar essas ações.

## Quem usa

| Quem | Para quê |
|---|---|
| Dono | Acompanhar avaliações, configurar a equipe e controlar respostas. |
| Gerente e funcionário | Acompanhar avaliações e agir sobre respostas conforme as permissões recebidas. |
| Sistema | Buscar avaliações e, se ativado e tecnicamente possível, gerar e publicar respostas automaticamente. |

## Jornadas

| Nº | Jornada | Quem | Não pode falhar |
|---|---|---|---|
| UC-01 | Conceder ou retirar permissões | Dono | Sim: acesso indevido expõe dados ou ações. |
| UC-02 | Consultar avaliações dos dois canais | Usuário autorizado | Sim: avaliações de outro comércio não podem aparecer. |
| UC-03 | Gerar e publicar resposta automaticamente | Sistema | Sim: resposta incorreta ou duplicada pode ficar pública. |
| UC-04 | Enviar, editar ou apagar resposta | Usuário autorizado | Sim: o efeito exibido deve corresponder ao efeito real. |

## UC-01 · Conceder ou retirar permissões

**Começa quando:** o dono abre o acesso da equipe.
**Precisa de:** dono autenticado no próprio comércio.

1. O dono convida gerente ou funcionário, ou escolhe uma pessoa existente.
2. Concede ou retira, separadamente, as permissões de ver, escrever, publicar, editar, apagar e configurar a automação.
3. O site salva a configuração e passa a aplicá-la também no servidor.

**Termina com:** cada pessoa acessando somente os dados e ações concedidos.

**Quando não vai bem**

| O que acontece | O que o sistema faz |
|---|---|
| Pessoa sem permissão tenta uma ação. | Bloqueia a ação e informa falta de acesso (deduzido). |
| Dono tenta gerir pessoa de outro comércio. | Bloqueia sem revelar dados desse comércio (deduzido). |

## UC-02 · Consultar avaliações

**Começa quando:** uma avaliação nova de Google ou Facebook é disponibilizada após a conexão, ou um usuário autorizado abre a lista.
**Precisa de:** comércio conectado ao canal, integração viável e permissão para ver.

1. O sistema associa cada avaliação ao comércio correto e à plataforma de origem.
2. O usuário vê somente as avaliações do seu comércio.

**Termina com:** avaliações reais dos canais disponíveis apresentadas com origem identificada.

**Quando não vai bem**

| O que acontece | O que o sistema faz |
|---|---|
| Um canal não responde ou a autorização vence. | Mostra que a sincronização está pendente, sem apresentar dados como atuais (deduzido). |
| Uma avaliação pertence a outro comércio. | Não a mostra nem permite consultá-la diretamente (deduzido de FR-02). |

## UC-03 · Gerar e publicar resposta automaticamente

**Começa quando:** uma avaliação nova atende aos critérios escolhidos pelo dono na configuração inicial.
**Precisa de:** configuração inicial feita pelo dono ou pessoa delegada, automação habilitada, autorização do canal, geração por IA disponível e publicação permitida pela plataforma.

1. O sistema recebe a avaliação e prepara uma resposta no tom configurado.
2. A IA gera a resposta sem exigir revisão humana prévia.
3. O servidor verifica formato, regras e conteúdo. Se a resposta falhar, tenta novamente dentro de um limite e pode usar modelo alternativo.
4. Somente após passar nas travas, o sistema publica na plataforma de origem e registra o resultado.
5. O dono consegue consultar a resposta e, quando a integração permitir, editá-la ou apagá-la.

**Termina com:** resposta publicada uma vez na plataforma de origem e estado correspondente no site.

**Quando não vai bem**

| O que acontece | O que o sistema faz |
|---|---|
| A IA falha ou a resposta não passa nas travas. | Tenta novamente dentro do limite, usa alternativa configurada e não publica se nenhuma passar (deduzido). |
| A publicação falha ou seu resultado é incerto. | Não declara sucesso; registra o estado para conferência antes de nova tentativa (deduzido). |
| A mesma avaliação chega outra vez. | Evita publicar resposta duplicada (deduzido). |

## UC-04 · Enviar, editar ou apagar resposta

**Começa quando:** o dono, ou alguém com a permissão correspondente, age sobre uma resposta.
**Precisa de:** acesso ao próprio comércio e suporte da integração para alterar a resposta na plataforma de origem.

1. A pessoa escreve e publica diretamente, sem aprovação do dono, ou seleciona uma resposta existente para editar ou apagar.
2. O site envia a alteração à plataforma quando esta oferecer a operação.
3. O site mostra o resultado efetivo e registra o estado da resposta.

**Termina com:** a resposta e o estado no site correspondendo ao resultado confirmado pela plataforma.

**Quando não vai bem**

| O que acontece | O que o sistema faz |
|---|---|
| A plataforma não oferece edição ou exclusão. | Informa a limitação; não finge que a resposta externa foi alterada (deduzido). |
| Duas pessoas tentam alterar a mesma resposta. | Não substitui silenciosamente uma alteração já confirmada (deduzido). |

## O que fica de fora

- Controle de estoque e jornadas de funcionários ficam fora da primeira versão.
- Avaliações anteriores à conexão, importação de funcionários e número de carteirinha ficam fora da primeira versão.
- Critérios concretos para selecionar avaliações, falhas de publicação e operações externas serão detalhados após a pesquisa técnica e a decisão com Erick.
