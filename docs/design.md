# Direção visual

**Projeto:** Mesa10 · **Versão:** 0.1 · **Data:** 2026-11-20

> **Em resumo:** O site Mesa10 usará as bases visuais do design system da Síntese Labs anexado ao projeto. A logo de Mesa10 ainda precisa ser criada e não será substituída pelo símbolo corporativo da Síntese Labs. O uso dos componentes deverá manter a meta WCAG 2.2 AA.

## Referências existentes

| Fonte | Onde está | Conteúdo | Acesso do agente |
|---|---|---|---|
| Guia do design system | `docs/design-system/readme.md` | Identidade, tipografia, cores, componentes e ressalvas. | Sim |
| Tokens | `docs/design-system/tokens/` | Cores, fontes, espaçamento e movimento. | Sim |
| Componentes e exemplos | `docs/design-system/components/` e `docs/design-system/ui_kits/` | Peças reutilizáveis e exemplos visuais. | Sim |
| Logo e favicons da Síntese Labs | `docs/design-system/assets/logos/` | Identidade da empresa, para referência. | Sim |

**Regra para tarefas:** consultar primeiro os tokens e as peças existentes. O anexo é referência de linguagem visual; a aplicação Mesa10 terá telas operacionais diferentes do site institucional. O guia informa que alguns componentes de exemplo, como Select, Tabs e Dialog, não estão completos em acessibilidade; sua adoção em produção depende de correção ou substituição que atenda NFR-02.

## Bases que serão usadas

- **Temas:** escuro e claro a partir dos tokens do anexo; o guia é escuro por padrão.
- **Cores:** usar tokens sem copiar cores em cada tela. O guia define violeta como ação principal no tema escuro e marrom no claro.
- **Tipografia:** Sora para títulos; Calibri/Carlito para texto e interface, conforme o anexo.
- **Espaçamento, cantos e movimento:** usar os tokens do anexo; respeitar redução de movimento.
- **Componentes:** reaproveitar bases de botões, campos e cartões quando apropriadas e acessíveis. Tabelas, listas de avaliações e controles de permissão exigem desenho específico para Mesa10.
- **Texto:** interface em português do Brasil conforme NFR-01; mensagens claras para falha de conexão, IA e publicação.

## Logo Mesa10

- Uma marca própria de Mesa10 precisa ser criada antes do acabamento das telas.
- A marca deve conviver com os temas claro e escuro e ter versão reduzida para ícone.
- O símbolo de cinco nós da Síntese Labs não foi escolhido como logo do produto; o guia restringe seu uso dentro da marca de origem.
- Forma, proporções e aprovação da logo de Mesa10 ainda não foram definidas. A tarefa de identidade deve produzir opções para escolha e verificar leitura em tamanhos pequenos.

## O que está definido e o que falta

- **Definido:** uso do design system da Síntese Labs como referência visual para o site; necessidade de logo própria; seis telas/grupos de telas descritos em `docs/wireframes.md`.
- **Pendente:** logo final, composição das telas, opções visuais para seleção de avaliações e confirmação de contraste/acessibilidade dos componentes usados.
