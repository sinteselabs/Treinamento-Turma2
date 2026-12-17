# 03-01 · Conexão local ao mesa10-preview

- CLI Supabase 3.6.0 adicionada em `frontend/`. Cliente Vite configurado localmente com URL e chave publicável. O Git ignora o arquivo de ambiente.
- A prévia respondeu ao GET de saúde e à consulta de configuração de Auth. E-mail exige confirmação e Google está desabilitado.
- O cliente da aplicação recebeu 401 (42501) nas leituras anônimas de comércios, membros e avaliações. Nenhum dado foi retornado. Não houve escrita remota.
- Na base desta branch, passaram 24 testes, tipos, lint e build. O PR #75 contém testes adicionais em revisão.
- Pendentes a conferência do histórico remoto e a prova de isolamento com duas contas (T-019 e T-029).
- Chromium exibiu a tela de entrada da build local. O botão Google aparece, mas o provedor ainda precisa ser habilitado na prévia. O Blueprint informativo apontou as duas pendências anteriores de decisões substituídas e caminhos no mapa.

## Após a integração do #75

O vínculo local com mesa10-preview foi confirmado. A comparação do histórico encontrou as seis migrações. Uma consulta somente leitura confirmou RLS nas sete tabelas públicas, nenhuma permissão direta de escrita para anon e authenticated e ausência de contas confirmadas ou comércios. O frontend passou nos 42 testes, tipos, lint e build. Passaram 51 testes Deno. A validação com duas sessões do aplicativo segue pendente.
