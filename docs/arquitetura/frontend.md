---
title: Frontend
type: nota
tags: [arquitetura, frontend]
status: estavel
created: 2026-12-03
updated: 2026-12-14
summary: Telas e abas do PWA, o router por hash e por quê, o container de estado, os tokens de tema e tipografia, e o que está montado para instalação.
---

# Frontend

React 19 + Vite, sem biblioteca de router nem de estado. Código em
`frontend/src/`.

## Telas

`App.tsx` decide: sem token → `AuthScreen` (login e cadastro, sempre escura);
supervisor pode abrir `AdminScreen` (painel de aprovação); senão `PontoScreen`.
`InstallPrompt` aparece por cima quando faz sentido.

`PontoScreen` é o **container de estado** das três abas: os dados vivem nele, não
em cada aba, porque trocar de aba não pode refazer as requisições e várias ações
mexem em mais de uma aba (corrigir no Histórico muda os números do Treino).

| Aba | Componente | O que tem |
|---|---|---|
| **Treino** (inicial) | `TreinoScreen` | Botão começar/finalizar, `MetaSemana` (meta, streak de semanas, recorde diário), festa e resumo de conquistas, convite de fresh start, `RegistroTreino` (abre sozinho após o check-out), `RegistroDeSeries` (Fase B, com o treino aberto) |
| **Histórico** | `HistoricoScreen` | `MapaDoAno`, lista paginada de sessões com lápis de correção e registro, dicas `?` |
| **Perfil** | `PerfilScreen` | Sair e, para supervisor, Painel |

Barra de abas no rodapé (`Abas.tsx`), aba ativa com `aria-current="page"`. Botão
de tema ao lado do nome APEX, por pedido explícito. Sair saiu do cabeçalho
porque ficava colado no botão mais usado do app.

## Router por hash

`rota.ts`: `#/treino`, `#/historico`, `#/perfil`. O **hash é a fonte da
verdade**: o botão voltar do aparelho troca de aba e recarregar mantém a pessoa
onde estava. Hash desconhecido cai na aba inicial (nunca tela em branco).

Por quê: o GitHub Pages não tem fallback de SPA; com rota de caminho, F5 em
`/historico` daria 404. Quando precisar de rota com parâmetro, a troca por
biblioteca é em `rota.ts` — os componentes só conhecem `useAba`
([decisão](../decisoes/2026-09-02-router-por-hash.md)).

## Comunicação com a API

- `api.ts`: uma função por rota; `ApiError` (com status) para resposta do
  servidor, `ErroDeRede` para falha de transporte; 401 com token → sessão
  expirada. `VITE_API_URL` define a base.
- `rede.ts`: nova tentativa só em leitura; escrita se verifica
  ([cold start e falha de rede](../regras/cold-start-e-falha-de-rede.md)).
- `sessao.ts` e `AuthContext.tsx`: token no `localStorage` (`gym-monkey.auth`),
  `tokenExpirado` na abertura ([autenticação](../regras/autenticacao-e-aprovacao.md)).
- O front **não recalcula regra**: streak, meta, `contavel`, `corrigivel` e
  limites do registro vêm do servidor. `calculos.ts` ficou com formatação,
  agrupamento por dia e a lógica de falha.

## Tema

- Paleta em **tokens CSS** no `index.css` (`--fundo`, `--superficie`, `--texto`,
  `--marca`, `--marca-texto`, `--perigo`, `--ok`...), redefinidos no escuro.
  A marca é o ciano do lobo: `#0e7490` no claro e `#22d3ee` no escuro;
  `--marca-texto` é o texto sobre ela (branco no claro, `#03141a` no escuro).
  O botão verde segue o mesmo padrão: `--ok` de fundo e `--texto-sobre-ok` em
  cima (branco sobre `#15803d` no claro, `#03141a` sobre `#22c55e` no escuro).
  Nenhuma regra escreve cor crua.
- **Dois estados no botão**; "sistema" é a ausência de escolha. O botão só grava
  quando a escolha **difere** do aparelho — voltar ao tema do celular apaga a
  escolha e o app volta a seguir `prefers-color-scheme` (chave
  `gym-monkey.tema`). Sem escolha, o `<html>` fica **sem** `data-tema`.
- Aplicado no `main.tsx` antes do React montar (sem piscar).
- Login sempre escuro via `data-tela`, sem sobrescrever a escolha.
- `color-scheme` acompanha (o seletor de data/hora escurece); `theme-color` da
  barra: `#0e7490` no claro, `#0b0f14` no escuro.

## Tipografia

**8 degraus** (`--txt-2xs` 10px a `--txt-2xl` 26px), 3 pesos, 1 espaçamento,
2 famílias (`--fonte-texto` do sistema, `--fonte-titulo` Anton). `--txt-campo`
(16px) é obrigatório em todo campo — o Safari do iOS dá zoom ao focar campo
menor que 16px. A caixa da dica declara família, peso e caixa por inteiro: é
superfície própria. Guarda em `frontend/test/tipografia.test.ts`.

## Dicas `?`

Componente `Dica` próprio, e não `title`: o atributo só aparece no hover, e em
celular não existe hover. Abre no toque, fecha tocando fora, de novo ou com Esc.
Os números das dicas (ex.: teto da correção) são **repetidos à mão** no texto — se
mudarem no servidor, o texto mente.

## PWA

- `vite-plugin-pwa` com `registerType: autoUpdate`; nome **APEX**;
  `background_color` `#070b10`, a borda do lobo (a splash do Android saía
  branca quando era claro); `theme_color` do manifest fixo em `#0e7490`, o
  ciano do tema claro (manifest não aceita media query; o `tema.ts` troca a
  barra para `#0b0f14` no escuro).
- **Ícones**: o lobo do APEX é o `public/favicon.svg`, desenho vetorial. Todos
  os PNG (192, 512, maskable, apple-touch, favicon-32) saem dele com
  `npm run gerar-icones` (`scripts/gerar-icones.mjs`, com `sharp`). Mudou o
  desenho, regera e commita os PNG
  ([identidade visual](../decisoes/2026-12-14-identidade-visual-apex.md)).
- Metatags `apple-mobile-web-app-*`; `InstallPrompt` ensina o caminho no Safari
  do iPhone e mostra "Instalar" onde há suporte nativo.
- Toque e área segura: `100dvh`, `env()` nas bordas, alvos de 44px.
- `npm run dev:mobile`: HTTPS autoassinado na rede local, com proxy `/api` →
  `localhost:3000` (sem CORS). Ver [TESTE MOBILE](../TESTE-MOBILE.md).
- Pendente: onboarding de instalação como fluxo (hoje é só a dica flutuante).

## Relacionadas

- [Stack](stack.md)
- [Testes e CI](testes-e-ci.md)
- [Regras de negócio](../regras/README.md)
