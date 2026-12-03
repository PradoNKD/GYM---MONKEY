import { WeekStatus } from '@prisma/client';

// Meta semanal e streak de semanas (v1.0; sem congelamento desde 2026-12-03).
//
// Por que semana e nao dia: streak diaria pune o descanso -- para nao perder a
// sequencia a pessoa treina todo dia, que e exatamente o contrario do que se
// quer. O limiar de formacao de habito medido e 4+ sessoes por semana durante
// 6 semanas (Kaushal & Rhodes, J Behav Med 2015), e a semana comporta folga.
//
// Ate 2026-12-03 havia duas redes de protecao: tokens de congelamento (semana
// perdida nao zerava) e reparo (meta + 1 na semana seguinte devolvia a
// sequencia). As duas sairam por decisao do dono do produto -- ver
// docs/decisoes/2026-12-03-fim-do-congelamento-e-reparo.md. As semanas que ja
// foram fechadas assim continuam no historico como estao; CONGELADA segue no
// enum so por isso, e nenhuma semana nova recebe esse status.
//
// Este arquivo e so aritmetica: nao conhece Prisma nem HTTP. A maquina de
// estados fica testavel sem banco, e o servico so cuida de persistir.

/** Meta = dias distintos com treino contavel na semana. */
export const META_MIN = 3;
export const META_MAX = 6;
export const META_PADRAO = 3;

/** Semanas seguidas sem nenhum treino que ativam o modo "recomeco". */
export const SEMANAS_DE_AUSENCIA = 4;

export type EstadoSemanal = {
  streakSemanas: number;
};

export const ESTADO_INICIAL: EstadoSemanal = { streakSemanas: 0 };

export type FechamentoSemana = {
  status: WeekStatus;
  meta: number;
  treinos: number;
  streakAntes: number;
  streakDepois: number;
};

export function metaValida(meta: number): boolean {
  return Number.isInteger(meta) && meta >= META_MIN && meta <= META_MAX;
}

/**
 * Fecha UMA semana e devolve o novo estado. Funcao pura: mesmo estado + mesma
 * entrada = mesmo resultado, o que e o que torna o fechamento preguicoso
 * (lazy) seguro de repetir.
 *
 * Bateu a meta, a sequencia sobe. Nao bateu, zera.
 */
export function fecharSemana(
  estado: EstadoSemanal,
  entrada: { meta: number; treinos: number },
): { resultado: FechamentoSemana; estado: EstadoSemanal } {
  const { meta, treinos } = entrada;
  const streakAntes = estado.streakSemanas;
  const cumpriu = treinos >= meta;
  const streakDepois = cumpriu ? streakAntes + 1 : 0;

  return {
    resultado: {
      status: cumpriu ? WeekStatus.CUMPRIDA : WeekStatus.PERDIDA,
      meta,
      treinos,
      streakAntes,
      streakDepois,
    },
    estado: { streakSemanas: streakDepois },
  };
}
