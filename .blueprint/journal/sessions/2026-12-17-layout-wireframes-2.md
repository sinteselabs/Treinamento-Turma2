# 2026-12-17 · Layout dos wireframes (parte 2: Equipe e onboarding)

- **Equipe:** lista "Pessoas (N)" com o dono primeiro ("Todas"), avatar, papel, estado e resumo "X de 6"; painel da pessoa escolhida com as seis permissões e as descrições do wireframe, aviso de que valem no servidor e Desativar/Reativar; estado vazio "Você ainda não cadastrou ninguém"; botão "Cadastrar pessoa" leva o foco ao convite. A permissão passou a se chamar "Configurar respostas automáticas".
- **Diferença mantida:** sem botão "Salvar permissões"; cada permissão é salva na hora, porque a 03-02 grava uma por vez.
- **Onboarding:** "Etapa N de 4" com as etapas numeradas (concluída com ✓, atual destacada com `aria-current="step"`) e "Resumo das escolhas"; primeiro acesso começa na etapa 1 com o cadastro do comércio. Segmento e cidade seguem a decidir (notas do Figma).
- **Verificação:** 37 testes, tipos e lint; prévia local com dados fictícios. Sem Supabase hospedado.
