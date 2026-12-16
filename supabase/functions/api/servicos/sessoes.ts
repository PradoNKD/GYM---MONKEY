// Sessoes de treino -- porte do SessionsService do Nest. As regras (duracao,
// cooldown, travas da correcao) moram em _shared/regras; aqui fica o que
// conversa com o banco. Os comentarios do "porque" de cada trava estao no
// original e em docs/regras/.

import { and, asc, count, desc, eq, gte, isNotNull, lt, lte, or, type SQL, sql } from 'drizzle-orm';
import type { Db } from '../../_shared/db/conexao.ts';
import { exerciseSet, membership, sessionCorrection, workoutSession } from '../../_shared/db/schema.ts';
import { freshStart } from '../../_shared/regras/conquistas.ts';
import type { WorkoutType } from '../../_shared/regras/enums.ts';
import { janelaDoMapa } from '../../_shared/regras/mapa.ts';
import {
  ESFORCO_MAX,
  ESFORCO_MIN,
  MAX_TIPOS,
  normalizarRegistro,
  NOTA_MAX,
  type RegistroEntrada,
} from '../../_shared/regras/registro.ts';
import {
  AUMENTO_MAX_CORRECAO_MIN,
  AUTO_FECHAMENTO_MIN,
  baseParaAumento,
  classificar,
  cooldownRestante,
  DURACAO_MIN_MIN,
  ehContabil,
} from '../../_shared/regras/regras.ts';
import { chaveDoDia, minutosEntre, semanaDe, somarDias } from '../../_shared/regras/tempo.ts';
import { erro } from '../erros.ts';
import { ehConflito, fusoDoUsuario, type Relogio } from './comum.ts';
import type { Conquistas } from './conquistas.ts';
import type { Semanas } from './semanas.ts';

type Sessao = typeof workoutSession.$inferSelect;

/**
 * Quantas correcoes a sessao tem, na mesma consulta (decide o `corrigivel`).
 * O id da sessao vai qualificado A MAO: num select de uma tabela so o Drizzle
 * escreve `"id"` sem prefixo, e dentro da subconsulta isso seria o id da
 * propria SessionCorrection -- a contagem dava sempre zero.
 */
const totalDeCorrecoes = sql<number>`(
  select count(*) from ${sessionCorrection}
  where ${sessionCorrection.sessionId} = "WorkoutSession"."id"
)::int`;

export class Sessoes {
  constructor(
    private readonly db: Db,
    private readonly agora: Relogio,
    private readonly semanas: Semanas,
    private readonly conquistas: Conquistas,
  ) {}

  private async grupoDoUsuario(userId: string): Promise<string | null> {
    const [vinculo] = await this.db
      .select({ groupId: membership.groupId })
      .from(membership)
      .where(eq(membership.userId, userId))
      .orderBy(asc(membership.createdAt))
      .limit(1);
    return vinculo?.groupId ?? null;
  }

  private async aberta(userId: string) {
    const [s] = await this.db
      .select()
      .from(workoutSession)
      .where(and(eq(workoutSession.userId, userId), eq(workoutSession.status, 'OPEN')))
      .limit(1);
    return s;
  }

  /**
   * Serie sem check e plano, nao treino feito: some quando o treino fecha
   * (decisao do dono em 2026-12-16; a tela avisa antes de finalizar). Na mesma
   * transacao do fechamento, para nunca existir treino fechado com serie
   * pendente.
   */
  private async descartarSeriesPendentes(tx: Pick<Db, 'delete'>, sessionId: string) {
    await tx
      .delete(exerciseSet)
      .where(and(eq(exerciseSet.sessionId, sessionId), eq(exerciseSet.done, false)));
  }

  /**
   * Fecha sessoes esquecidas abertas ha mais de AUTO_FECHAMENTO_MIN, com o fim
   * no limite (inicio + 6h), nao em "agora". Nao e contabil.
   */
  async fecharAbandonadas(userId: string): Promise<number> {
    const abertas = await this.db
      .select()
      .from(workoutSession)
      .where(and(eq(workoutSession.userId, userId), eq(workoutSession.status, 'OPEN')));

    let fechadas = 0;
    for (const sessao of abertas) {
      if (minutosEntre(sessao.startedAt, this.agora()) <= AUTO_FECHAMENTO_MIN) continue;

      await this.db.transaction(async (tx) => {
        await tx
          .update(workoutSession)
          .set({
            status: 'AUTO_CLOSED',
            endedAt: new Date(sessao.startedAt.getTime() + AUTO_FECHAMENTO_MIN * 60000),
            durationMin: AUTO_FECHAMENTO_MIN,
            source: 'SYSTEM',
          })
          .where(eq(workoutSession.id, sessao.id));
        await this.descartarSeriesPendentes(tx, sessao.id);
      });
      fechadas++;
    }
    return fechadas;
  }

  async emAndamento(userId: string) {
    await this.fecharAbandonadas(userId);
    const aberta = await this.aberta(userId);
    return aberta ? this.paraResposta(aberta) : null;
  }

  /** Inicia um treino. O horario vem SEMPRE do servidor. */
  async abrir(userId: string): Promise<Sessao> {
    const timezone = await fusoDoUsuario(this.db, userId);
    await this.fecharAbandonadas(userId);

    if (await this.aberta(userId)) throw erro(400, 'Voce ja tem um treino em andamento');

    const agora = this.agora();

    // Cooldown: o fim mais recente, qualquer que seja o status.
    const [ultima] = await this.db
      .select({ endedAt: workoutSession.endedAt })
      .from(workoutSession)
      .where(and(eq(workoutSession.userId, userId), isNotNull(workoutSession.endedAt)))
      .orderBy(desc(workoutSession.endedAt))
      .limit(1);

    const faltam = cooldownRestante(ultima?.endedAt ?? null, agora);
    if (faltam > 0) throw erro(400, `Aguarde ${faltam} min para iniciar outro treino`);

    try {
      const [criada] = await this.db
        .insert(workoutSession)
        .values({
          userId,
          groupId: await this.grupoDoUsuario(userId),
          startedAt: agora,
          dayKey: chaveDoDia(agora, timezone),
          status: 'OPEN',
          source: 'APP',
        })
        .returning();
      return criada;
    } catch (e) {
      // Dois check-ins simultaneos: o indice "um aberto por usuario" decide.
      if (ehConflito(e)) throw erro(400, 'Voce ja tem um treino em andamento');
      throw e;
    }
  }

  /** Finaliza o treino em andamento, aplicando duracao minima e maxima. */
  async fechar(userId: string): Promise<Sessao> {
    await fusoDoUsuario(this.db, userId);
    await this.fecharAbandonadas(userId);

    const aberta = await this.aberta(userId);
    if (!aberta) throw erro(400, 'Nenhum treino em andamento');

    const fim = this.agora();
    const { status, durationMin } = classificar(minutosEntre(aberta.startedAt, fim));

    return await this.db.transaction(async (tx) => {
      const [fechada] = await tx
        .update(workoutSession)
        .set({ status, endedAt: fim, durationMin })
        .where(eq(workoutSession.id, aberta.id))
        .returning();
      await this.descartarSeriesPendentes(tx, aberta.id);
      return fechada;
    });
  }

  /** Um botao so: abre se estiver fechado, fecha se aberto. */
  async alternar(userId: string) {
    const aberta = await this.emAndamento(userId);
    const sessao = aberta ? await this.fechar(userId) : await this.abrir(userId);
    return this.paraResposta(sessao);
  }

  /** Streak em dias (atual e recorde), no fuso do usuario, so com dias contaveis. */
  async streaks(userId: string): Promise<{ atual: number; recorde: number }> {
    const timezone = await fusoDoUsuario(this.db, userId);

    const dias = await this.db
      .selectDistinct({ dayKey: workoutSession.dayKey })
      .from(workoutSession)
      .where(and(eq(workoutSession.userId, userId), eq(workoutSession.status, 'COMPLETED')));

    const comTreino = new Set(dias.map((d) => d.dayKey));
    const hoje = chaveDoDia(this.agora(), timezone);

    // Se ainda nao treinou hoje, a sequencia pode estar viva desde ontem.
    let cursor = comTreino.has(hoje) ? hoje : somarDias(hoje, -1);
    let atual = 0;
    while (comTreino.has(cursor)) {
      atual++;
      cursor = somarDias(cursor, -1);
    }

    let recorde = 0;
    for (const dia of comTreino) {
      if (comTreino.has(somarDias(dia, -1))) continue;
      let corrida = 0;
      let passo = dia;
      while (comTreino.has(passo)) {
        corrida++;
        passo = somarDias(passo, 1);
      }
      recorde = Math.max(recorde, corrida);
    }

    return { atual, recorde };
  }

  /** Semana corrente: DIAS distintos com sessao contavel e minutos somados. */
  async resumoSemanal(userId: string): Promise<{ treinos: number; minutos: number }> {
    const timezone = await fusoDoUsuario(this.db, userId);
    const { inicio, fim } = semanaDe(this.agora(), timezone);

    const sessoes = await this.db
      .select({ dayKey: workoutSession.dayKey, durationMin: workoutSession.durationMin })
      .from(workoutSession)
      .where(
        and(
          eq(workoutSession.userId, userId),
          eq(workoutSession.status, 'COMPLETED'),
          gte(workoutSession.dayKey, inicio),
          lte(workoutSession.dayKey, fim),
        ),
      );

    const dias = new Set(sessoes.map((s) => s.dayKey));
    const minutos = sessoes.reduce((total, s) => total + (s.durationMin ?? 0), 0);
    return { treinos: dias.size, minutos };
  }

  async resumo(userId: string) {
    const timezone = await fusoDoUsuario(this.db, userId);
    const [emAndamento, diarias, semana, meta, conquistas] = await Promise.all([
      this.emAndamento(userId),
      this.streaks(userId),
      this.resumoSemanal(userId),
      // Fecha as semanas vencidas e avalia conquistas de passagem: e o que
      // substitui o job agendado.
      this.semanas.resumo(userId),
      this.conquistas.avaliar(userId),
    ]);

    return {
      emAndamento,
      streak: diarias.atual,
      recordeDiario: diarias.recorde,
      semana,
      meta,
      conquistas,
      freshStart: freshStart(chaveDoDia(this.agora(), timezone)),
      regras: {
        duracaoMinimaMin: DURACAO_MIN_MIN,
        registro: {
          tiposMax: MAX_TIPOS,
          esforcoMin: ESFORCO_MIN,
          esforcoMax: ESFORCO_MAX,
          notaMax: NOTA_MAX,
        },
      },
    };
  }

  /**
   * `comRegistro: false` quando quem pede nao e o dono (o supervisor que
   * corrige o horario de alguem): ele ve frequencia, nunca o registro pessoal
   * (restricao 3). Os campos continuam na resposta, vazios, porque a tela
   * conta com o formato.
   */
  private paraResposta(sessao: Sessao, jaCorrigida = false, comRegistro = true) {
    return {
      id: sessao.id,
      startedAt: sessao.startedAt,
      endedAt: sessao.endedAt,
      durationMin: sessao.durationMin,
      status: sessao.status,
      source: sessao.source,
      dayKey: sessao.dayKey,
      // Sempre lista: o Prisma devolvia [] e a tela conta com isso.
      workoutTypes: (comRegistro ? (sessao.workoutTypes ?? []) : []) as WorkoutType[],
      effort: comRegistro ? sessao.effort : null,
      note: comRegistro ? sessao.note : null,
      contavel: ehContabil(sessao.status),
      corrigivel: sessao.status !== 'OPEN' && !jaCorrigida,
    };
  }

  /**
   * Historico paginado por cursor (o id da ultima sessao da pagina anterior),
   * na ordem (startedAt desc, id desc). Cursor que nao e da pessoa = pagina vazia.
   */
  async listar(userId: string, opcoes: { cursor?: string; limite?: number } = {}) {
    const limite = Math.min(Math.max(opcoes.limite ?? 20, 1), 50);

    let depoisDoCursor: SQL | undefined;
    if (opcoes.cursor) {
      const [c] = await this.db
        .select({ startedAt: workoutSession.startedAt, id: workoutSession.id })
        .from(workoutSession)
        .where(and(eq(workoutSession.id, opcoes.cursor), eq(workoutSession.userId, userId)));
      if (!c) return { itens: [], proximoCursor: null };
      // (startedAt, id) < (cursor) escrito com os operadores do Drizzle: um
      // Date cru dentro de sql`` nao passa pelo mapeamento da coluna e o
      // driver recusa (era um 500 na segunda pagina).
      depoisDoCursor = or(
        lt(workoutSession.startedAt, c.startedAt),
        and(eq(workoutSession.startedAt, c.startedAt), lt(workoutSession.id, c.id)),
      );
    }

    const encontradas = await this.db
      .select({ sessao: workoutSession, correcoes: totalDeCorrecoes })
      .from(workoutSession)
      .where(and(eq(workoutSession.userId, userId), depoisDoCursor))
      .orderBy(desc(workoutSession.startedAt), desc(workoutSession.id))
      .limit(limite + 1); // 1 extra so pra saber se existe proxima pagina

    const temMais = encontradas.length > limite;
    const itens = temMais ? encontradas.slice(0, limite) : encontradas;

    return {
      itens: itens.map((l) => this.paraResposta(l.sessao, l.correcoes > 0)),
      proximoCursor: temMais ? itens[itens.length - 1].sessao.id : null,
    };
  }

  /** Historico + numeros da home numa so ida ao servidor. */
  async historicoComResumo(userId: string, opcoes: { cursor?: string; limite?: number } = {}) {
    await this.fecharAbandonadas(userId);
    const [pagina, resumo] = await Promise.all([this.listar(userId, opcoes), this.resumo(userId)]);
    return { ...pagina, resumo };
  }

  /** Dias com treino contavel, para a grade do ano. Ausencia e fundo, nao dado. */
  async mapa(userId: string) {
    const timezone = await fusoDoUsuario(this.db, userId);
    const hoje = chaveDoDia(this.agora(), timezone);

    const [primeiro] = await this.db
      .select({ dayKey: workoutSession.dayKey })
      .from(workoutSession)
      .where(and(eq(workoutSession.userId, userId), eq(workoutSession.status, 'COMPLETED')))
      .orderBy(asc(workoutSession.dayKey))
      .limit(1);

    const { inicio, fim } = janelaDoMapa(primeiro?.dayKey ?? null, hoje);

    const agrupados = await this.db
      .select({
        dia: workoutSession.dayKey,
        treinos: count(),
        minutos: sql<number>`coalesce(sum(${workoutSession.durationMin}), 0)::int`,
      })
      .from(workoutSession)
      .where(
        and(
          eq(workoutSession.userId, userId),
          eq(workoutSession.status, 'COMPLETED'),
          gte(workoutSession.dayKey, inicio),
          lte(workoutSession.dayKey, fim),
        ),
      )
      .groupBy(workoutSession.dayKey);

    const dias = agrupados.sort((a, b) => a.dia.localeCompare(b.dia));

    return {
      inicio,
      fim,
      dias,
      total: {
        dias: dias.length,
        treinos: dias.reduce((t, d) => t + d.treinos, 0),
        minutos: dias.reduce((t, d) => t + d.minutos, 0),
      },
    };
  }

  private async sessaoComFuso(sessionId: string) {
    const [s] = await this.db.select().from(workoutSession).where(eq(workoutSession.id, sessionId));
    if (!s) throw erro(404, 'Sessao nao encontrada');
    return s;
  }

  /**
   * Correcao auditada: grava o antes, o depois, quem e por que na mesma
   * transacao. E a unica porta por onde um horario vindo do cliente e aceito.
   * As quatro travas vieram da auditoria de 2026-08-27 (ver o Nest e
   * docs/regras/correcao-auditada.md).
   */
  async corrigir(
    autorId: string,
    sessionId: string,
    dados: { startedAt?: string; endedAt?: string; reason: string },
    ehSupervisor = false,
  ) {
    const sessao = await this.sessaoComFuso(sessionId);

    if (sessao.userId !== autorId && !ehSupervisor) {
      throw erro(403, 'Voce so pode corrigir os seus treinos');
    }
    if (sessao.status === 'OPEN') {
      throw erro(400, 'Finalize o treino antes de corrigir os horarios');
    }

    // 1. O inicio nao se mexe (e dele que sai o dia em que o treino conta).
    if (!ehSupervisor && dados.startedAt !== undefined) {
      throw erro(
        400,
        'So o horario de fim pode ser corrigido. Para mudar o inicio, peca a um supervisor.',
      );
    }

    // 2. Uma correcao por sessao.
    if (!ehSupervisor) {
      const [{ total }] = await this.db
        .select({ total: count() })
        .from(sessionCorrection)
        .where(eq(sessionCorrection.sessionId, sessao.id));
      if (total > 0) throw erro(400, 'Este treino ja foi corrigido uma vez. Peca a um supervisor.');
    }

    const inicioNovo = dados.startedAt ? new Date(dados.startedAt) : sessao.startedAt;
    const fimNovo = dados.endedAt ? new Date(dados.endedAt) : sessao.endedAt;

    if (Number.isNaN(inicioNovo.getTime()) || (fimNovo && Number.isNaN(fimNovo.getTime()))) {
      throw erro(400, 'Data invalida');
    }
    if (!fimNovo) throw erro(400, 'A sessao precisa ter um fim');
    if (fimNovo.getTime() <= inicioNovo.getTime()) throw erro(400, 'O fim tem de ser depois do inicio');
    if (fimNovo.getTime() > this.agora().getTime()) throw erro(400, 'Nao da pra registrar treino no futuro');

    // 3. O fim cabe na janela de auto-encerramento (6h) contada do inicio.
    if (minutosEntre(inicioNovo, fimNovo) > AUTO_FECHAMENTO_MIN) {
      throw erro(400, `O fim tem de estar dentro de ${AUTO_FECHAMENTO_MIN / 60}h do inicio do treino`);
    }

    const duracaoBruta = minutosEntre(inicioNovo, fimNovo);

    // 4. Reduzir e livre; aumentar, no maximo AUMENTO_MAX_CORRECAO_MIN (na duracao bruta).
    if (!ehSupervisor) {
      const aumento = duracaoBruta - baseParaAumento(sessao);
      if (aumento > AUMENTO_MAX_CORRECAO_MIN) {
        throw erro(
          400,
          `A correcao pode aumentar o treino em no maximo ${AUMENTO_MAX_CORRECAO_MIN} min. Para mais que isso, peca a um supervisor.`,
        );
      }
    }

    const { status, durationMin } = classificar(duracaoBruta);
    const timezone = await fusoDoUsuario(this.db, sessao.userId);

    return await this.db.transaction(async (tx) => {
      await tx.insert(sessionCorrection).values({
        sessionId: sessao.id,
        authorId: autorId,
        reason: dados.reason,
        startedAtBefore: sessao.startedAt,
        startedAtAfter: inicioNovo,
        endedAtBefore: sessao.endedAt,
        endedAtAfter: fimNovo,
        statusBefore: sessao.status,
        statusAfter: status,
      });

      const [atualizada] = await tx
        .update(workoutSession)
        .set({
          startedAt: inicioNovo,
          endedAt: fimNovo,
          durationMin,
          status,
          source: 'CORRECTION',
          dayKey: chaveDoDia(inicioNovo, timezone),
        })
        .where(eq(workoutSession.id, sessao.id))
        .returning();

      // A sessao acabou de gastar a correcao: nao e mais corrigivel pelo dono.
      return this.paraResposta(atualizada, true, sessao.userId === autorId);
    });
  }

  /**
   * Registro da Fase A (tipos, esforco, nota). Fora da trava de correcao de
   * proposito: rotulo nao decide streak, meta nem placar.
   *
   * So o dono, sem excecao para o supervisor: o registro e anotacao pessoal, e
   * o supervisor ve frequencia, nunca anotacao (restricao 3). A resposta traz
   * o registro inteiro, entao abrir a escrita seria abrir a leitura tambem.
   */
  async anotar(autorId: string, sessionId: string, dados: RegistroEntrada) {
    const sessao = await this.sessaoComFuso(sessionId);

    if (sessao.userId !== autorId) {
      throw erro(403, 'Voce so pode anotar os seus treinos');
    }

    const registro = normalizarRegistro(dados);

    // Corpo vazio nao e erro, so nao dispara escrita a toa.
    if (Object.keys(registro).length > 0) {
      await this.db.update(workoutSession).set(registro).where(eq(workoutSession.id, sessao.id));
    }

    return this.buscarParaResposta(sessionId);
  }

  private async buscarParaResposta(sessionId: string) {
    const [l] = await this.db
      .select({ sessao: workoutSession, correcoes: totalDeCorrecoes })
      .from(workoutSession)
      .where(eq(workoutSession.id, sessionId));
    return this.paraResposta(l.sessao, l.correcoes > 0);
  }

  /** Trilha de auditoria de uma sessao, do mais recente pro mais antigo. */
  async correcoes(autorId: string, sessionId: string, ehSupervisor = false) {
    const sessao = await this.sessaoComFuso(sessionId);

    if (sessao.userId !== autorId && !ehSupervisor) {
      throw erro(403, 'Voce so pode ver os seus treinos');
    }

    return this.db
      .select()
      .from(sessionCorrection)
      .where(eq(sessionCorrection.sessionId, sessionId))
      .orderBy(desc(sessionCorrection.createdAt));
  }
}
