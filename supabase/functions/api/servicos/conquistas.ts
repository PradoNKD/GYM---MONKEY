// Conquistas avaliadas na leitura -- porte do ConquistasService do Nest.
// A linha e unica por (usuario, codigo): repetir a avaliacao nao duplica nem
// re-comemora nada.

import { and, asc, count, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from '../../_shared/db/conexao.ts';
import { achievement, weeklyResult, workoutSession } from '../../_shared/db/schema.ts';
import {
  type ConquistaAvaliada,
  estatisticasDosDias,
  type EstatisticasDoUsuario,
  MARCOS,
  marcosAlcancados,
  proximoMarco,
  RECORDE_MINIMO_PARA_FESTA,
  RECORDES,
  recordesAtuais,
} from '../../_shared/regras/conquistas.ts';
import { AchievementKind, WeekStatus } from '../../_shared/regras/enums.ts';
import { ehConflito, fusoDoUsuario, type Relogio } from './comum.ts';

type Linha = typeof achievement.$inferSelect;

export class Conquistas {
  constructor(private readonly db: Db, private readonly agora: Relogio) {}

  /** O retrato do qual tudo e deduzido: dias treinados (com minutos) e semanas fechadas. */
  private async estatisticas(userId: string): Promise<EstatisticasDoUsuario> {
    const [porDia, semanas] = await Promise.all([
      this.db
        .select({
          dia: workoutSession.dayKey,
          minutos: sql<number>`coalesce(sum(${workoutSession.durationMin}), 0)::int`,
        })
        .from(workoutSession)
        .where(and(eq(workoutSession.userId, userId), eq(workoutSession.status, 'COMPLETED')))
        .groupBy(workoutSession.dayKey),
      this.db
        .select({
          status: weeklyResult.status,
          streakDepois: weeklyResult.streakDepois,
          reparo: weeklyResult.reparo,
        })
        .from(weeklyResult)
        .where(eq(weeklyResult.userId, userId)),
    ]);

    return {
      ...estatisticasDosDias(porDia),
      semanasCumpridas: semanas.filter((s) => s.status === WeekStatus.CUMPRIDA).length,
      melhorStreakSemanas: Math.max(0, ...semanas.map((s) => s.streakDepois)),
      reparou: semanas.some((s) => s.reparo),
    };
  }

  /**
   * Avalia e grava o que mudou. Devolve as conquistas ainda NAO comemoradas --
   * e o que a tela usa para fazer a festa uma vez so.
   */
  async avaliar(userId: string) {
    await fusoDoUsuario(this.db, userId); // 404 se a pessoa nao existe

    const stats = await this.estatisticas(userId);
    const existentes = await this.db.select().from(achievement).where(eq(achievement.userId, userId));
    const porCodigo = new Map(existentes.map((a) => [a.code, a]));

    const alcancadas: ConquistaAvaliada[] = [...marcosAlcancados(stats), ...recordesAtuais(stats)];

    for (const conquista of alcancadas) {
      const gravada = porCodigo.get(conquista.code);

      if (!gravada) {
        await this.criar(userId, conquista);
        continue;
      }

      // Marco nao muda depois de conquistado.
      if (conquista.kind === AchievementKind.MARCO) continue;

      // Recorde: so mexe quando a marca antiga cai de verdade.
      if ((conquista.value ?? 0) <= (gravada.value ?? 0)) continue;

      await this.db
        .update(achievement)
        .set({ value: conquista.value, unlockedAt: this.agora(), seenAt: null })
        .where(eq(achievement.id, gravada.id));
    }

    const naoVistas = await this.db
      .select()
      .from(achievement)
      .where(and(eq(achievement.userId, userId), isNull(achievement.seenAt)))
      .orderBy(asc(achievement.unlockedAt));

    const [{ total }] = await this.db
      .select({ total: count() })
      .from(achievement)
      .where(and(eq(achievement.userId, userId), eq(achievement.kind, 'MARCO')));

    return {
      novas: naoVistas.map((a) => this.paraResposta(a)),
      total,
      proximo: proximoMarco(
        stats,
        new Set(
          [...porCodigo.values(), ...alcancadas]
            .filter((a) => a.kind === AchievementKind.MARCO)
            .map((a) => a.code),
        ),
      ),
    };
  }

  private async criar(userId: string, conquista: ConquistaAvaliada) {
    // A PRIMEIRA marca de um recorde nao vira festa: so a superacao comemora,
    // e so a partir de um valor que signifique algo.
    const comemora = conquista.kind === AchievementKind.MARCO ||
      (conquista.value ?? 0) >= RECORDE_MINIMO_PARA_FESTA;

    try {
      await this.db.insert(achievement).values({
        userId,
        code: conquista.code,
        kind: conquista.kind,
        value: conquista.value,
        unlockedAt: this.agora(),
        seenAt: comemora ? null : this.agora(),
      });
    } catch (e) {
      // Duas leituras simultaneas conquistando a mesma coisa: a perdedora nao
      // tem nada a corrigir.
      if (!ehConflito(e)) throw e;
    }
  }

  /** Marca a festa como feita. Sem isso, a tela comemoraria em toda visita. */
  async marcarVistas(userId: string) {
    const marcadas = await this.db
      .update(achievement)
      .set({ seenAt: this.agora() })
      .where(and(eq(achievement.userId, userId), isNull(achievement.seenAt)))
      .returning({ id: achievement.id });

    return { marcadas: marcadas.length };
  }

  /** O catalogo inteiro: o que ja foi conquistado e o que ainda falta. */
  async listar(userId: string) {
    await this.avaliar(userId);

    const gravadas = await this.db.select().from(achievement).where(eq(achievement.userId, userId));
    const porCodigo = new Map(gravadas.map((a) => [a.code, a]));

    return {
      // Marco legado so aparece para quem o tem.
      marcos: MARCOS.filter((m) => !m.legado || porCodigo.has(m.code)).map((m) => {
        const gravada = porCodigo.get(m.code);
        return {
          code: m.code,
          nome: m.nome,
          descricao: m.descricao,
          conquistado: Boolean(gravada),
          em: gravada?.unlockedAt ?? null,
        };
      }),
      recordes: RECORDES.map((r) => {
        const gravada = porCodigo.get(r.code);
        return {
          code: r.code,
          nome: r.nome,
          unidade: r.unidade,
          valor: gravada?.value ?? 0,
          em: gravada?.unlockedAt ?? null,
        };
      }),
    };
  }

  private paraResposta(a: Linha) {
    const marco = MARCOS.find((m) => m.code === a.code);
    const recorde = RECORDES.find((r) => r.code === a.code);

    return {
      code: a.code,
      kind: a.kind,
      nome: marco?.nome ?? recorde?.nome ?? a.code,
      descricao: marco?.descricao ?? null,
      unidade: recorde?.unidade ?? null,
      valor: a.value,
      em: a.unlockedAt,
    };
  }
}
