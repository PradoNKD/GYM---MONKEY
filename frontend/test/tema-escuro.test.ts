import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Fora de `src/` pelo mesmo motivo da guarda de tipografia: le arquivo do
// disco (ver tipografia.test.ts).
const indexCss = readFileSync(join(import.meta.dirname, "..", "src", "index.css"), "utf-8");

/**
 * Guarda da paleta escura.
 *
 * O `index.css` repete a paleta escura em dois blocos: o do `@media
 * (prefers-color-scheme: dark)` (quem segue o celular) e o de
 * `data-tema="escuro"` / `data-tela="escura"` (quem escolheu, e a tela de
 * entrada). CSS nao deixa reaproveitar um bloco dentro e fora de media query,
 * entao a repeticao fica -- e esta guarda avisa quando um token entra num
 * bloco e esquece o outro (aconteceu quase com o `--marca-texto` do APEX).
 */

/** Variaveis (`--nome: valor;`) de um trecho de CSS, sem comentarios. */
function variaveis(trecho: string): Map<string, string> {
  const semComentario = trecho.replace(/\/\*[\s\S]*?\*\//g, "");
  const mapa = new Map<string, string>();
  for (const [, nome, valor] of semComentario.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    mapa.set(nome, valor.trim());
  }
  return mapa;
}

/** O corpo do primeiro bloco `{ ... }` que comeca em `inicio`. */
function blocoApos(inicio: string): string {
  const posicao = indexCss.indexOf(inicio);
  if (posicao < 0) throw new Error(`nao achei "${inicio}" no index.css`);
  const abre = indexCss.indexOf("{", posicao + inicio.length);
  const fecha = indexCss.indexOf("}", abre);
  return indexCss.slice(abre + 1, fecha);
}

const doSistema = variaveis(blocoApos(':root:not([data-tema="claro"])'));
const escolhido = variaveis(blocoApos(':root[data-tela="escura"]'));
const claro = variaveis(blocoApos(":root {"));

describe("paleta escura", () => {
  it("acha os dois blocos escuros com tokens de verdade", () => {
    // Sem esta assercao, um seletor mudado faria os testes abaixo compararem
    // dois mapas vazios e passarem.
    expect(doSistema.size).toBeGreaterThan(15);
    expect(escolhido.size).toBeGreaterThan(15);
    expect(doSistema.get("--marca")).toBeDefined();
  });

  it("e a mesma no bloco do sistema e no da escolha", () => {
    expect(Object.fromEntries(escolhido)).toEqual(Object.fromEntries(doSistema));
  });

  it("so redefine tokens que existem no tema claro", () => {
    const soNoEscuro = [...doSistema.keys()].filter((nome) => !claro.has(nome));
    expect(soNoEscuro).toEqual([]);
  });

  it("redefine todo token de cor da marca do tema claro", () => {
    const daMarca = [...claro.keys()].filter((nome) => nome.startsWith("--marca"));
    expect(daMarca.length).toBeGreaterThanOrEqual(4);
    expect(daMarca.filter((nome) => !doSistema.has(nome))).toEqual([]);
  });
});
