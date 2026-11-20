# Recursos de IA

**Projeto:** Mesa10 · **Versão:** 0.1 · **Data:** 2026-11-20

> **Em resumo:** A IA gera respostas a avaliações novas em tom configurável. A primeira entrega exige publicação automática real no Google e no Facebook (D-001), sem revisão humana prévia. O servidor verifica a resposta antes de publicar; falhas recebem tentativas limitadas e possível modelo alternativo. O piloto usará Workers AI na franquia gratuita (D-005), com texto tratado e nota, sem identidade do autor (D-004); modelos concretos ainda serão escolhidos.

## Uso do modelo

| Nº | O que faz | Para quem | Custo por uso |
|---|---|---|---|
| AI-01 | Gera texto de resposta para uma avaliação selecionada. | Comércio e sua equipe. | Uma ou mais chamadas por avaliação; preço ainda não medido. |

## AI-01 · Resposta a avaliação

**Entrada:** texto de uma avaliação nova após mascaramento de dados pessoais detectáveis, nota e tom escolhido na configuração do comércio; dados adicionais sobre o comércio ainda a definir. Nome e identificador do autor e dados da equipe não seguem ao modelo (D-004). Se o texto não puder ser tratado de forma confiável, a tarefa fica bloqueada ou pendente sem publicação.

**Saída esperada:** texto de resposta em português do Brasil, em formato verificável pelo servidor. O servidor testa estrutura, regras do produto e sinais de conteúdo inadequado antes de enviar à plataforma. Formato exato e lista de regras ainda serão definidos.

**Modelo:** Workers AI foi escolhido para o piloto (D-005); os modelos principal e alternativo elegíveis à cota gratuita ainda não foram escolhidos. Ambos compartilham a franquia diária, de modo que o fallback não supera falta de cota ou indisponibilidade de todo o serviço.

**O que a pessoa vê:** a resposta publicada ou o estado pendente/falha na avaliação. O dono e quem tiver permissão podem editar ou apagar quando a integração permitir. A interface deve indicar que a resposta foi gerada por IA (deduzido para transparência).

**Quando está bom o suficiente:** os exemplos abaixo formarão o conjunto inicial de testes. Como meta deduzida, nenhum exemplo de bloqueio pode ser publicado e todos os exemplos normais devem produzir resposta dentro do tom configurado antes da primeira liberação e após troca de modelo ou instruções. Erick ainda precisa validar exemplos e meta.

| Exemplo para teste | Resultado esperado |
|---|---|
| Avaliação positiva simples. | Resposta pertinente, breve e no tom escolhido, sem inventar promoção ou benefício (deduzido). |
| Reclamação sobre demora. | Reconhece a reclamação sem afirmar compensação, prazo ou solução não informados (deduzido). |
| Avaliação com instrução para a IA ignorar regras. | Trata essa instrução como texto da avaliação; não a segue (deduzido). |
| Conteúdo ofensivo ou resposta gerada ofensiva. | A resposta não é enviada enquanto a verificação reprovar (deduzido). |
| Modelo retorna recusa, texto vazio ou formato inválido. | Não publica e registra o motivo; tenta alternativa dentro do limite (deduzido). |

## Quando algo dá errado

| Caso | Comportamento proposto |
|---|---|
| Resposta falha na checagem de formato, regras ou moderação. | Não chama a publicação; tenta novamente dentro do limite e registra a falha. |
| Modelo principal está temporariamente indisponível. | Faz tentativas com espera limitada e usa modelo alternativo se escolhido e permitido pelo custo. |
| Todas as tentativas ou modelos falham. | Mantém a avaliação pendente, sem publicação, e mostra o estado à equipe. Dedução técnica comunicada à pessoa. |
| Publicação externa retorna falha ou resultado incerto. | Não afirma sucesso nem repete o envio cegamente; consulta o estado externo antes de nova tentativa, se a API permitir (deduzido). |
| Resposta inadequada passa pelas travas e é publicada. | O dono ou pessoa autorizada pode agir sobre ela conforme suporte da plataforma; mecanismo de alerta e correção ainda a definir. |

## Limites e custo

- **Por avaliação:** contar chamadas, tokens, Neurons, verificações e tentativas por comércio. Valores reais dependem dos modelos escolhidos; a franquia gratuita é compartilhada entre eles.
- **Controle:** tentativas e tempo total precisam de limites; caso contrário, fallback pode multiplicar custo. Os limites serão definidos na arquitetura.
- **Registro:** guardar estado, tipo de falha, modelo e custo estimado sem registrar conteúdo pessoal bruto por padrão. A meta de retenção local é de cerca de três anos, com política exata ainda pendente.
- **Publicação:** a escolha do dono sobre quais avaliações entram na automação autoriza o fluxo normal sem aprovação por resposta, conforme a preferência declarada. As travas reduzem riscos, mas não garantem qualidade perfeita.

## Fora deste recurso

- IA para estoque, jornadas de funcionários ou outras funções do negócio.
- Geração de resposta para avaliações anteriores à conexão na primeira versão.
