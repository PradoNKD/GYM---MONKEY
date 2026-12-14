import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { VitePWA } from 'vite-plugin-pwa'

// Em dev e nos testes a app roda na raiz ('/'); no GitHub Pages ela fica sob
// o subcaminho do repositorio. O workflow de deploy passa VITE_BASE=/GYM---MONKEY/.
// Sem isso, os caminhos absolutos apontariam pra raiz do dominio e a pagina
// abriria sem assets.
const base = process.env.VITE_BASE ?? '/'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // `npm run dev:mobile` (mode=mobile) sobe o dev server em HTTPS e escutando
  // na rede local, pra abrir no iPhone real e testar a instalacao do PWA. O
  // service worker so registra em HTTPS quando o host nao e localhost, dai o
  // certificado autoassinado do basic-ssl. O `npm run dev` normal segue igual.
  const modoMobile = mode === 'mobile'
  const env = loadEnv(mode, process.cwd(), 'VITE_')

  return {
    base,
    plugins: [
      react(),
      ...(modoMobile ? [basicSsl()] : []),
      VitePWA({
        registerType: 'autoUpdate',
        devOptions: { enabled: true },
        includeAssets: ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png'],
        manifest: {
          name: 'APEX',
          lang: 'pt-BR',
          short_name: 'APEX',
          description: 'Registro de treino com metas, recordes e evolução',
          // Barra de status no tema claro (o tema.ts troca em tempo real).
          theme_color: '#0e7490',
          // O Android monta a splash com background_color + icone + name (o
          // theme_color so pinta a barra de status). Antes era #f4f4f2, um
          // branco-gelo, e a splash saia toda branca. E a cor da borda do lobo.
          background_color: '#070b10',
          display: 'standalone',
          scope: base,
          start_url: base,
          icons: [
            {
              src: `${base}icon-192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}icon-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            // Sem um icone maskable o Android encaixa o nosso dentro de uma
            // placa branca. Estes tem o lobo reduzido na zona segura, sobre o
            // fundo dele (gerados por scripts/gerar-icones.mjs).
            {
              src: `${base}icon-maskable-192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: `${base}icon-maskable-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
      }),
    ],
    // host: true -> escuta em 0.0.0.0 pra o celular na mesma rede alcancar.
    //
    // O proxy mantem a API na mesma origem da pagina: o celular abre
    // https://<ip-do-pc>:5173, origem que o CORS da funcao nao conhece. Por
    // aqui o telefone so fala com o Vite, que repassa para a Edge Function
    // (/api/x -> <projeto>/functions/v1/api/x). O `.env.mobile` aponta
    // VITE_API_URL pra /api.
    server: modoMobile
      ? {
          host: true,
          proxy: {
            '/api': {
              target: env.VITE_SUPABASE_URL,
              changeOrigin: true,
              rewrite: (caminho) => `/functions/v1${caminho}`,
            },
          },
        }
      : undefined,
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: './src/test/setup.ts',
      css: false,
      // Fixo de proposito: o .env local aponta para o projeto Supabase de
      // verdade, e teste nenhum pode falar com ele.
      env: {
        VITE_API_URL: 'http://localhost:3000',
        VITE_SUPABASE_URL: '',
        VITE_SUPABASE_ANON_KEY: '',
      },
    },
  }
})
