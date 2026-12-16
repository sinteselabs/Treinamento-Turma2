# 2026-12-16 · CI: imagem do Postgres pelo espelho da AWS

- **Problema:** o job `PostgreSQL · schema, RLS & onboarding` falhou nos PRs #68 e #69 antes de rodar qualquer teste. O `docker pull postgres:17` recebeu `authentication required` e depois `429 Too Many Requests` do Docker Hub, mesmo depois de rodar o job de novo.
- **Mudança:** `.github/workflows/ci.yml` passa a usar `public.ecr.aws/docker/library/postgres:17`, o espelho oficial das Docker Official Images na AWS. Em 2026-12-16, `docker manifest inspect` mostrou o mesmo digest do `postgres:17` do Docker Hub (`sha256:453e9d90…`).
- **Como testar:** o próprio job de PostgreSQL deste PR precisa baixar a imagem e passar.
- **Risco:** o espelho também limita downloads anônimos, mas o limite é por segundo e por IP, sem a cota que estourou no Docker Hub. Para voltar atrás, basta trocar a linha `image`.
