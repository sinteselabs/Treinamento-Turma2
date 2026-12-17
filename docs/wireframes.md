# Telas e navegação

**Projeto:** Mesa10 · **Versão:** 0.1 · **Data:** 2026-11-20

> **Em resumo:** A primeira versão tem login, onboarding, avaliações e respostas, equipe e permissões, conexões com Google/Facebook e configuração da automação. O desenho abaixo indica conteúdo e ordem, não a aparência final. O site deve funcionar em celular e computador.

## Wireframes visuais

O canvas [Mesa10 — Telas](https://claude.ai/artifact/GCy2rHThF7mkXsHouSgczG) mostra as seis telas em computador (1280 px) e celular (360 px), com ajustes para tema, perfil (dono, gerente ou funcionário), cada permissão e estados de vazio, erro, carregamento e falha de canal. As notas do canvas trazem ordem de foco e leitura, nomes de controles e os pontos ainda a decidir. No modo Play, os quadros de celular navegam entre si. A fonte editável pela equipe é o arquivo Figma [Mesa10 — Telas (wireframes)](https://www.figma.com/design/fMt8pRvBAawdMQv2ijp7v0), compartilhado com permissão de edição: a página "Telas" traz as 12 telas (seis de computador e seis de celular) no estado padrão, como camadas editáveis, e a página "Estados e notas" traz 12 estados-chave e as notas de acessibilidade e pendências, como imagens. O canvas é privado do Pedro e continua como referência interativa (todos os ajustes e o modo Play); quando a revisão precisar dele, o Pedro conduz compartilhando a tela.

## Telas

| Tela | Quem vê | Ação principal | Jornada |
|---|---|---|---|
| Login | Dono, gerente, funcionário | Entrar na conta. | UC-01 a UC-04 |
| Onboarding | Dono | Cadastrar comércio, conectar canais e selecionar avaliações para automação. | UC-02, UC-03 |
| Avaliações e respostas | Pessoa com permissões correspondentes | Ver avaliações e resposta, escrever ou publicar conforme acesso. | UC-02 a UC-04 |
| Equipe e permissões | Dono | Cadastrar pessoas e conceder ou retirar acessos. | UC-01 |
| Conexões | Dono; outros acessos ainda não definidos | Ver estado e conectar Google/Facebook. | UC-02 |
| Automação | Dono ou pessoa delegada | Selecionar avaliações e controlar publicação automática. | UC-03 |

**Abertura:** celular a partir de 360 px e computador. Em tela estreita, navegação e detalhes ficam em sequência; em tela larga, lista e detalhe podem ficar lado a lado (deduzido de NFR-03).
**Acessibilidade:** NFR-02 exige WCAG 2.2 AA; toda ação deve ter nome acessível e funcionar por teclado. Os componentes do anexo precisam ser verificados antes de uso em produção.

## Login

```text
Marca Mesa10 [logo a criar]
Título: Entrar
Campo de e-mail
Controle de autenticação [método a decidir]
Botão Entrar
Mensagem de erro, quando houver
```

**Carregando:** indica a tentativa de entrada e evita envio repetido (deduzido).
**Erro:** informa falha sem revelar dados de outra conta (deduzido).

## Onboarding

```text
Progresso das etapas
1. Dados básicos do comércio
2. Conectar Google
3. Conectar Facebook
4. Escolher quais avaliações entram na automação
Resumo das escolhas e estado de cada conexão
Botão Concluir [condições de ativação ainda a definir]
```

**Sem conexão:** mostra qual canal ainda não foi conectado e como retomar (deduzido).
**Erro:** preserva as escolhas já feitas e indica a etapa que falhou (deduzido).

## Avaliações e respostas

```text
Navegação principal
Título: Avaliações
Estado de sincronização de Google e Facebook
Lista de avaliações novas: canal, conteúdo e estado da resposta
Detalhe da avaliação selecionada
Resposta gerada ou escrita e seu estado
Ações permitidas: gerar, escrever, publicar, editar, apagar
```

**Sem avaliações:** indica que ainda não há avaliações novas desde a conexão (deduzido).
**Falha:** diferencia erro de sincronização, erro da IA e publicação não confirmada (deduzido).
**Sem permissão:** esconde a ação e o servidor bloqueia seu uso direto, conforme FR-04.

## Equipe e permissões

```text
Título: Equipe
Lista de gerentes e funcionários cadastrados
Botão Convidar/Cadastrar
Dados da pessoa: nome, e-mail, papel
Permissões independentes: ver, escrever, publicar, editar, apagar, configurar respostas automáticas
Botão Salvar
```

**Sem equipe:** oferece o primeiro cadastro (deduzido).
**Sem permissão:** gerente e funcionário não entram nessa tela.

## Conexões

```text
Título: Conexões
Google: estado, ação de conectar ou retomar
Facebook: estado, ação de conectar ou retomar
Aviso: somente avaliações novas após a conexão entram no site
```

**Erro:** identifica o canal afetado sem afirmar que avaliações foram sincronizadas (deduzido).

## Automação

```text
Título: Respostas automáticas
Estado: ligada/desligada [comportamento inicial a definir]
Seleção das avaliações que entram [opções a definir]
Tom das respostas [opções a definir]
Botão Salvar
Histórico/estado das tentativas [forma a definir]
```

**Sem suporte de publicação:** mostra a limitação do canal; não promete publicação automática.
**Sem permissão:** não permite alterar configuração.

## Navegação

```text
Login -> Onboarding (dono no primeiro acesso) -> Avaliações e respostas
Avaliações e respostas -> Conexões / Automação / Equipe
Conexões -> Avaliações e respostas
Automação -> Avaliações e respostas
```

## Fora da primeira versão

- Telas de estoque, controle de jornada, importação de cadastros e consulta de avaliações anteriores à conexão.
