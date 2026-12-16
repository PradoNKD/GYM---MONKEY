// Series e cargas (Fase B) -- porte do ExerciciosService do Nest.
// O catalogo e por pessoa e se monta sozinho a partir do que ela escreve.
// Fase 1: cada serie tem tipo (aquecimento, normal, drop, falha) e check de
// feita; so a serie que conta (`serieQueConta`) entra em progressao.

import { and, asc, count, desc, eq, ne } from 'drizzle-orm';
import type { Db } from '../../_shared/db/conexao.ts';
import { exercise, exerciseSet, workoutSession } from '../../_shared/db/schema.ts';
import { SessionStatus, SetKind } from '../../_shared/regras/enums.ts';
import {
  limparNome,
  normalizar,
  PESO_MAX_G,
  progressao,
  recorde,
  REPS_MAX,
  REPS_MIN,
  SERIES_MAX_POR_EXERCICIO,
  serieQueConta,
} from '../../_shared/regras/exercicios.ts';
import { erro } from '../erros.ts';
import { ehConflito } from './comum.ts';
import { ehUuid } from '../validacao.ts';

/**
 * `tipo` e `feita` sao opcionais para a tela antiga (cacheada no celular pelo
 * PWA), que so manda reps e carga: sem eles a serie e NORMAL e feita, como
 * sempre foi.
 */
export type SerieEntrada = { reps: number; pesoG: number | null; tipo?: SetKind; feita?: boolean };

/** Como a serie sai da API. */
export type SerieSaida = { reps: number; pesoG: number | null; tipo: SetKind; feita: boolean };

export class Exercicios {
  constructor(private readonly db: Db) {}

  private async porSlug(userId: string, slug: string) {
    const [e] = await this.db
      .select()
      .from(exercise)
      .where(and(eq(exercise.userId, userId), eq(exercise.slug, slug)));
    return e;
  }

  /** Mesmo nome normalizado = mesmo exercicio; a unicidade no banco resolve a corrida. */
  private async acharOuCriar(userId: string, nome: string) {
    const limpo = limparNome(nome);
    if (!limpo) throw erro(400, 'O exercicio precisa de um nome');

    const slug = normalizar(limpo);
    const existente = await this.porSlug(userId, slug);
    if (existente) return existente;

    try {
      const [criado] = await this.db.insert(exercise).values({ userId, name: limpo, slug }).returning();
      return criado;
    } catch (e) {
      if (!ehConflito(e)) throw e;
      return (await this.porSlug(userId, slug))!;
    }
  }

  /** Treino de outra pessoa responde igual a treino inexistente: 404. */
  private async sessaoDoUsuario(userId: string, sessionId: string) {
    const [s] = await this.db
      .select({ id: workoutSession.id, status: workoutSession.status })
      .from(workoutSession)
      .where(and(eq(workoutSession.id, sessionId), eq(workoutSession.userId, userId)));
    if (!s) throw erro(404, 'Treino nao encontrado');
    return s;
  }

  private validar(series: SerieEntrada[]) {
    if (series.length > SERIES_MAX_POR_EXERCICIO) {
      throw erro(400, `No maximo ${SERIES_MAX_POR_EXERCICIO} series por exercicio`);
    }
    for (const s of series) {
      if (!Number.isInteger(s.reps) || s.reps < REPS_MIN || s.reps > REPS_MAX) {
        throw erro(400, `Repeticoes devem ser um numero inteiro de ${REPS_MIN} a ${REPS_MAX}`);
      }
      if (s.pesoG === null) continue;
      if (!Number.isInteger(s.pesoG) || s.pesoG < 0 || s.pesoG > PESO_MAX_G) {
        throw erro(400, 'Carga invalida');
      }
    }
  }

  /**
   * Salva as series de UM exercicio no treino, substituindo as anteriores dele
   * (apagar e regravar numa transacao: a tela manda a lista inteira).
   *
   * Serie sem check so existe com o treino ABERTO: ao finalizar, ela e
   * descartada (`Sessoes.fechar`). Num treino ja fechado -- a pessoa anotando o
   * ultimo exercicio depois do check-out -- serie sem marcacao e feita (a tela
   * nao mostra check), e serie marcada como NAO feita nao e gravada. Essa
   * ultima e a gravacao de um check que chegou depois do check-out (a fila da
   * tela ainda tinha um PUT a caminho): grava-la como feita ressuscitaria a
   * serie que o finalizar acabou de descartar.
   */
  async salvarSeries(userId: string, sessionId: string, nomeDoExercicio: string, series: SerieEntrada[]) {
    await this.sessaoDoUsuario(userId, sessionId);
    this.validar(series);
    const ex = await this.acharOuCriar(userId, nomeDoExercicio);

    await this.db.transaction(async (tx) => {
      // O status e lido AQUI, com a linha do treino travada. Um finalizar ao
      // mesmo tempo espera este PUT terminar (e depois apaga as series sem check
      // que ele gravou), ou termina antes e este PUT ja ve o treino fechado.
      // Lido fora da transacao, o PUT podia ver o treino aberto, o finalizar
      // fechar e descartar, e o PUT regravar serie sem check num treino ja
      // fechado. A trava tambem impede dois PUTs do mesmo treino de apagarem
      // um sem ver o outro e duplicarem as series.
      const [atual] = await tx
        .select({ status: workoutSession.status })
        .from(workoutSession)
        .where(eq(workoutSession.id, sessionId))
        .for('update');
      const aberta = atual.status === SessionStatus.OPEN;
      const paraGravar = aberta ? series : series.filter((s) => s.feita !== false);

      await tx
        .delete(exerciseSet)
        .where(and(eq(exerciseSet.sessionId, sessionId), eq(exerciseSet.exerciseId, ex.id)));
      if (paraGravar.length > 0) {
        await tx.insert(exerciseSet).values(
          paraGravar.map((s, i) => ({
            sessionId,
            exerciseId: ex.id,
            position: i + 1,
            reps: s.reps,
            weightG: s.pesoG,
            kind: s.tipo ?? SetKind.NORMAL,
            done: aberta ? (s.feita ?? true) : true,
          })),
        );
      }
    });

    return this.doTreino(userId, sessionId);
  }

  async removerExercicio(userId: string, sessionId: string, exerciseId: string) {
    await this.sessaoDoUsuario(userId, sessionId);

    // So apaga se o exercicio for da pessoa (o treino ja foi conferido acima).
    const [dono] = await this.db
      .select({ id: exercise.id })
      .from(exercise)
      .where(and(eq(exercise.id, exerciseId), eq(exercise.userId, userId)));
    if (dono) {
      await this.db
        .delete(exerciseSet)
        .where(and(eq(exerciseSet.sessionId, sessionId), eq(exerciseSet.exerciseId, exerciseId)));
    }

    return this.doTreino(userId, sessionId);
  }

  async doTreino(userId: string, sessionId: string) {
    await this.sessaoDoUsuario(userId, sessionId);

    const series = await this.db
      .select({
        exerciseId: exerciseSet.exerciseId,
        nome: exercise.name,
        reps: exerciseSet.reps,
        weightG: exerciseSet.weightG,
        kind: exerciseSet.kind,
        done: exerciseSet.done,
      })
      .from(exerciseSet)
      .innerJoin(exercise, eq(exercise.id, exerciseSet.exerciseId))
      .where(and(eq(exerciseSet.sessionId, sessionId), eq(exercise.userId, userId)))
      .orderBy(asc(exerciseSet.exerciseId), asc(exerciseSet.position));

    const porExercicio = new Map<string, { id: string; nome: string; series: SerieSaida[] }>();
    for (const s of series) {
      const atual = porExercicio.get(s.exerciseId) ?? { id: s.exerciseId, nome: s.nome, series: [] };
      atual.series.push({ reps: s.reps, pesoG: s.weightG, tipo: s.kind, feita: s.done });
      porExercicio.set(s.exerciseId, atual);
    }

    return { exercicios: [...porExercicio.values()] };
  }

  /** Catalogo para o autocompletar: mais usados primeiro, depois por nome. */
  async sugestoes(userId: string) {
    const exercicios = await this.db
      .select({ id: exercise.id, nome: exercise.name, series: count(exerciseSet.id) })
      .from(exercise)
      .leftJoin(exerciseSet, eq(exerciseSet.exerciseId, exercise.id))
      .where(eq(exercise.userId, userId))
      .groupBy(exercise.id);

    return {
      exercicios: exercicios.sort((a, b) => b.series - a.series || a.nome.localeCompare(b.nome)),
    };
  }

  /** Pontos do grafico: so treinos contaveis e so a serie que conta. */
  async progressaoDe(userId: string, exerciseId: string) {
    const [ex] = await this.db
      .select({ id: exercise.id, name: exercise.name })
      .from(exercise)
      .where(and(eq(exercise.id, exerciseId), eq(exercise.userId, userId)));
    if (!ex) throw erro(404, 'Exercicio nao encontrado');

    const linhas = await this.db
      .select({
        dia: workoutSession.dayKey,
        reps: exerciseSet.reps,
        pesoG: exerciseSet.weightG,
        tipo: exerciseSet.kind,
        feita: exerciseSet.done,
      })
      .from(exerciseSet)
      .innerJoin(workoutSession, eq(workoutSession.id, exerciseSet.sessionId))
      .where(
        and(
          eq(exerciseSet.exerciseId, exerciseId),
          eq(workoutSession.userId, userId),
          eq(workoutSession.status, 'COMPLETED'),
        ),
      );

    const pontos = progressao(linhas.filter(serieQueConta));
    return { exercicio: { id: ex.id, nome: ex.name }, pontos, recorde: recorde(pontos) };
  }

  /**
   * Series da ultima vez que a pessoa fez o exercicio -- a coluna ANTERIOR e o
   * "Repetir". `ignorar` tira o treino em andamento, para a "ultima vez" nao ser
   * o proprio treino de agora. Um `ignorar` que nao e UUID nao casa com treino
   * nenhum, entao e ignorado. So serie FEITA: a planejada que nao saiu nao e o
   * que a pessoa fez.
   */
  async ultimaVez(userId: string, exerciseId: string, ignorarSessionId?: string) {
    const filtros = [
      eq(exerciseSet.exerciseId, exerciseId),
      eq(exercise.userId, userId),
      eq(exerciseSet.done, true),
    ];
    if (ignorarSessionId && ehUuid(ignorarSessionId)) {
      filtros.push(ne(exerciseSet.sessionId, ignorarSessionId));
    }

    const [ultima] = await this.db
      .select({ sessionId: exerciseSet.sessionId, dia: workoutSession.dayKey })
      .from(exerciseSet)
      .innerJoin(exercise, eq(exercise.id, exerciseSet.exerciseId))
      .innerJoin(workoutSession, eq(workoutSession.id, exerciseSet.sessionId))
      .where(and(...filtros))
      .orderBy(desc(exerciseSet.createdAt))
      .limit(1);

    if (!ultima) return { dia: null, series: [] };

    const series: SerieSaida[] = await this.db
      .select({
        reps: exerciseSet.reps,
        pesoG: exerciseSet.weightG,
        tipo: exerciseSet.kind,
        feita: exerciseSet.done,
      })
      .from(exerciseSet)
      .where(
        and(
          eq(exerciseSet.exerciseId, exerciseId),
          eq(exerciseSet.sessionId, ultima.sessionId),
          eq(exerciseSet.done, true),
        ),
      )
      .orderBy(asc(exerciseSet.position));

    return { dia: ultima.dia, series };
  }
}
