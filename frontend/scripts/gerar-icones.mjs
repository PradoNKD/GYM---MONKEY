// Gera todos os icones PNG do app a partir do lobo em public/favicon.svg.
//
// Por que existe: o lobo do APEX e um desenho vetorial, mas o manifest do PWA,
// o iOS (apple-touch-icon) e navegadores antigos pedem PNG em tamanhos fixos.
// Mudou o desenho, roda de novo e commita os PNGs.
//
// - icon-192/512 e apple-touch-icon: o desenho inteiro, ate a borda. O fundo
//   escuro ja faz parte dele; o iOS e o launcher arredondam os cantos.
// - icon-maskable-192/512: o Android recorta o icone maskable num circulo (ou
//   outra forma) e so garante a "zona segura", um circulo de 80% do lado. O
//   lobo encosta nas bordas, entao so ele e reduzido, dentro do proprio SVG; o
//   fundo continua inteiro atras (colar o desenho pronto deixava uma emenda
//   quadrada).
// - favicon-32: para quem nao entende o favicon.svg.
//
// Rodar: npm run gerar-icones
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'

const ORIGEM = 'public/favicon.svg'
const ZONA_SEGURA = 0.78
// O fundo do lobo e este retangulo; tudo depois dele e a cabeca.
const FUNDO = '<rect width="512" height="512" fill="url(#fundo)"/>'

const texto = await readFile(ORIGEM, 'utf8')
if (!texto.includes(FUNDO)) throw new Error(`${ORIGEM} mudou: nao achei o retangulo do fundo`)

const svg = await sharp(Buffer.from(texto), { density: 300 }).png().toBuffer()

const deslocamento = (512 * (1 - ZONA_SEGURA)) / 2
const textoMaskable = texto
  .replace(FUNDO, `${FUNDO}<g transform="translate(${deslocamento} ${deslocamento}) scale(${ZONA_SEGURA})">`)
  .replace('</svg>', '</g></svg>')
const svgMaskable = await sharp(Buffer.from(textoMaskable), { density: 300 }).png().toBuffer()

async function inteiro(lado, destino) {
  await sharp(svg).resize(lado, lado).png().toFile(`public/${destino}`)
}

async function maskable(lado, destino) {
  await sharp(svgMaskable).resize(lado, lado).png().toFile(`public/${destino}`)
}

await inteiro(512, 'icon-512.png')
await inteiro(192, 'icon-192.png')
await inteiro(180, 'apple-touch-icon.png')
await inteiro(32, 'favicon-32.png')
await maskable(512, 'icon-maskable-512.png')
await maskable(192, 'icon-maskable-192.png')

console.log('Icones gerados em public/')
