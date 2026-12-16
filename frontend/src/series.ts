import { pesoParaCampo, resumoDasSeries } from "./pesos";
import type { Serie, TipoDeSerie } from "./types";

/**
 * Regras de tela das series da Fase 1 (tipo, check e coluna ANTERIOR), sem
 * React -- o editor em `SeriesDoTreino.tsx` usa, e os testes chamam direto.
 */

export const TIPOS: { valor: TipoDeSerie; nome: string; letra: string }[] = [
  { valor: "NORMAL", nome: "Normal", letra: "" },
  { valor: "AQUECIMENTO", nome: "Aquecimento", letra: "A" },
  { valor: "DROP", nome: "Drop", letra: "D" },
  { valor: "FALHA", nome: "Falha", letra: "F" },
];

/**
 * O que o selo da serie mostra: a letra do tipo, ou o numero da serie normal.
 * A contagem pula aquecimento, drop e falha, como no Hevy: "3" quer dizer a
 * terceira serie de trabalho, nao a terceira linha.
 */
export function seloDaSerie(series: { tipo: TipoDeSerie }[], indice: number): string {
  const tipo = series[indice].tipo;
  const letra = TIPOS.find((t) => t.valor === tipo)?.letra;
  if (letra) return letra;

  return String(series.slice(0, indice + 1).filter((s) => s.tipo === "NORMAL").length);
}

/** "40 × 10", ou "corpo × 12" sem carga. */
export function textoDaAnterior(s: { reps: number; pesoG: number | null }): string {
  return `${s.pesoG === null ? "corpo" : pesoParaCampo(s.pesoG)} × ${s.reps}`;
}

/**
 * O resumo de um exercicio na lista: as series de trabalho (o aquecimento nao
 * diz a carga do dia) e, com o treino aberto, quantas ainda estao sem check.
 */
export function resumoDoExercicio(series: Serie[], comCheck: boolean): string {
  const trabalho = series.filter((s) => s.tipo !== "AQUECIMENTO");
  const base = resumoDasSeries(trabalho.length > 0 ? trabalho : series);
  const pendentes = comCheck ? series.filter((s) => !s.feita).length : 0;

  return pendentes > 0 ? `${base} · ${pendentes} sem ✓` : base;
}
