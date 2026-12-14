# Gym Monkey / APEX

PWA de treino para um grupo fechado. Front React + Vite no GitHub Pages; API
numa Edge Function do Supabase (`supabase/functions/api`, Hono + Drizzle);
Postgres e Auth no Supabase. Fale com o dono em português do Brasil, em
linguagem simples.

## Antes de começar

- O cofre do Obsidian é `docs/`. Comece por `docs/inicio.md`; as convenções
  (frontmatter, tags, links) estão em `docs/como-usar-este-cofre.md`.
- O andamento da reestruturação para o APEX está em `docs/produto/fases.md`.
- Decisão nova vira nota em `docs/decisoes/` (com linha no `README.md` dela), e
  o dia de trabalho entra em `docs/diario/`, no mesmo PR da mudança.

## Revisão antes do merge

**Todo PR passa pelo agente `revisor-de-pr` (`.claude/agents/revisor-de-pr.md`)
antes de pedir o merge ao dono.**

1. Abriu o PR e o CI terminou: rode o `revisor-de-pr` com o número do PR.
2. Apontamento 🔴 [BLOQUEANTE]: corrija e rode o revisor de novo. Não peça
   merge com bloqueante aberto.
3. 🟡 [IMPORTANTE]: corrija ou escreva no PR por que fica.
4. Itens da seção "Problemas que já existiam" (código que o PR não criou)
   não bloqueiam, nem com 🔴: mostre ao dono, que decide quando e onde
   corrigir. Não corrija dentro de um PR que não tem nada a ver.
5. Ao pedir o merge, mostre ao dono o veredito e os apontamentos que ficaram.
   O parecer só vai como comentário no PR se o dono pedir.

## Regras do dono

- Nunca fazer push nem merge sem pedir.
- Produção (painel do Supabase, SQL de escrita, deploy) só com o OK do dono.
  Publicar sempre no `dev` antes da produção.
- Nunca digitar senha; nunca imprimir chave secreta ou `service_role`.
- Nunca commitar `frontend/.env.local`, arquivos `.sql` avulsos da raiz, o
  `README.md` da raiz quando só o fim de linha mudou, nem mudanças em
  `docs/.obsidian/` (o `app.json` e o `templates.json` versionados só mudam a
  pedido do dono).
- O repositório é público: nada de dado pessoal em código, teste, nota ou
  commit.
