---
title: Hospedagem e Supabase
type: pesquisa
tags: [pesquisa, infra, deploy, supabase]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Por que o app demora para abrir no Render (Oregon) e as opções medidas para sair dele, com os limites do Supabase free.
---

# Hospedagem e Supabase

## Pergunta

O app demora para abrir. É o Oregon? Migrar para o Supabase resolve, e a que
custo?

## Medição (2026-12-03)

`GET /health` em produção, que faz um único `SELECT 1`:

| Chamada | Tempo |
|---|---|
| 1ª (servidor dormindo) | **77,7 s** |
| 2ª a 4ª (acordado) | ~**400 ms** |

Dois problemas somados: o **cold start** do plano free do Render (dorme após
15 min) e a **distância** — a API está no Oregon (o `render.yaml` não define
`region`, e o padrão é Oregon) e o banco Neon em São Paulo. Cada consulta cruza
o continente duas vezes; telas com várias consultas pagam várias vezes.

## O que se verificou

**Render.** Regiões: Oregon, Ohio, Virgínia, Frankfurt, Singapura — **nenhuma
na América do Sul**. Free dorme após 15 min.

**Supabase free** (página de preços, lida em 2026-12-03):

- 500 MB de banco, 5 GB de egress, 50 mil usuários ativos/mês no Auth,
  500 mil invocações de Edge Function, 1 GB de storage, 2 projetos ativos.
- **Pausa após 7 dias de baixa atividade** (requisições reais ao banco/API
  contam; abrir o painel não). E-mail de aviso antes. Reativar no painel
  restaura tudo. Janela de restauração: planejar com 90 dias.
- `sa-east-1` (São Paulo) disponível. **Região não muda depois de criado.**

**Edge Functions.** Deno em isolates V8. Rodam perto de quem chama, mas podem
ser **fixadas numa região** (`x-region: sa-east-1` ou opção `region` do
supabase-js). Boot médio de 42 ms (P95 86 ms) segundo o próprio Supabase
(jul/2025). Limites: 256 MB, **2 s de CPU** por requisição (I/O não conta),
150 s de relógio no free. Acesso ao banco recomendado: supabase-js,
Postgres.js ou Drizzle. **Prisma não é suportado no Deno.**

**Auth.** Importa hash **bcrypt** com `admin.createUser({ password_hash })` —
ninguém troca de senha. Aceita `id` explícito, então dá para manter o UUID.
Access token de 1 h configurável, refresh token renovado pelo supabase-js.

**Prisma com Supabase só como banco:** suportado (pooler de sessão na 5432 para
servidor sempre ligado; de transação na 6543 com `pgbouncer=true` para
serverless).

**Manter o Nest perto do Brasil:** Fly.io tem `gru` (São Paulo), ~US$ 0–5/mês
com cartão; Railway e Koyeb não têm região na América do Sul; Cloud Run tem
`southamerica-east1`, mas sempre ligado sai do free; Oracle Always Free em São
Paulo funciona, mas a VM é por sua conta.

## O que se inferiu

- Fixar as funções em `sa-east-1` é obrigatório: uma função longe do banco paga
  a ida e volta a cada consulta, o mesmo problema de hoje.
- Uso diário evita a pausa em produção; o projeto de dev vai pausar entre
  rodadas de trabalho.

## O que decidimos

[Supabase híbrido](../decisoes/2026-12-03-supabase-hibrido.md).

## Fontes

- <https://supabase.com/pricing>
- <https://supabase.com/docs/guides/platform/project-pausing>
- <https://supabase.com/docs/guides/platform/regions>
- <https://supabase.com/docs/guides/functions/regional-invocation>
- <https://supabase.com/docs/guides/functions/limits>
- <https://supabase.com/docs/guides/functions/connect-to-postgres>
- <https://supabase.com/blog/persistent-storage-for-faster-edge-functions>
- <https://supabase.com/docs/guides/auth/sessions>
- <https://supabase.com/docs/guides/database/prisma>
- <https://www.prisma.io/docs/orm/prisma-client/deployment/edge/overview>
- <https://render.com/docs/regions> · <https://render.com/docs/free>
- <https://docs.fly.io/reference/regions/> · <https://docs.fly.io/about/pricing>
