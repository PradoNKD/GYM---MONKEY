// Fechamento semanal SEM job agendado -- porte do SemanasService do Nest.
//
// A semana fecha na primeira leitura depois que ela acabou: as linhas sao
// idempotentes por (usuario, semana), entao repetir o fechamento nao muda nada.
// Na Edge Function o motivo continua: nao ha processo acordado no domingo a
// meia-noite para rodar um cron.

import { and, asc, desc, eq, gte, lte } from 'drizzle-orm';
import type { Db } from '../../_shared/db/conexao.ts';
import { weeklyGoal, weeklyResult, workoutSession } from '../../_shared/db/schema.ts';
import {
  ESTADO_INICIAL,
  type EstadoSemanal,
  fecharSemana,
  META_MAX,
  META_MIN,
  metaValida,
  SEMANAS_DE_AUSENCIA,
} from '../../_shared/regras/semanas.ts';
import { inicioDaSemana, semanaDe, semanasEntre, somarDias } from '../../_shared/regras/tempo.ts';
import { erro } from '../erros.ts';
import { ehConflito, fusoDoUsuario, type Relogio } from './comum.ts';

/**
 * Ate quantas semanas para tras o fechamento preguicoso reconstroi. Quem some
 * por mais de um ano volta do zero -- e o que a regra de ausencia longa manda
 * de qualquer jeito -- e o teto impede que uma unica leitura grave centenas de
 * linhas de uma vez.
 */
const MAX_SEMANAS_RETROATIVAS = 53;

type Config = { meta: number; metaPendente: number | null; metaValidaDe: string | null };

export class Semanas {
  constructor(private readonly db: Db, private readonly agora: Relogio) {}

  private async config(userId: string): Promise<Config> {
    const [existente] = await this.db.select().from(weeklyGoal).where(eq(weeklyGoal.userId, userId));
    if (existente) return existente;

    // Criada na primeira leitura, em vez de no cadastro. Nao e upsert de
    // proposito: mexeria no updatedAt a cada leitura. A corrida do primeiro
    // acesso cai na unicidade e le o que a outra requisicao gravou.
    try {
      const [criada] = await this.db.insert(weeklyGoal).values({ userId }).returning();
      return criada;
    } catch (e) {
      if (!ehConflito(e)) throw e;
      const [gravada] = await this.db.select().from(weeklyGoal).where(eq(weeklyGoal.userId, userId));
      return gravada;
    }
  }

  /**
   * Poe em vigor a meta agendada quando a semana dela chega. Chamado antes de
   * fechar cada semana, em ordem, para uma semana antiga nunca ser julgada por
   * uma meta que so passou a valer depois dela.
   */
  private async aplicarMetaAgendada(userId: string, config: Config, semana: string): Promise<Config> {
    if (config.metaPendente === null || config.metaValidaDe === null) return config;
    if (config.metaValidaDe > semana) return config;

    const [salva] = await this.db
      .update(weeklyGoal)
      .set({ meta: config.metaPendente, metaPendente: null, metaValidaDe: null })
      .where(eq(weeklyGoal.userId, userId))
      .returning();
    return salva;
  }

  /**
   * A linha mais recente e, sozinha, o estado atual. Vale tambem para linha de
   * antes do fim do congelamento: uma semana CONGELADA guardou a sequencia em
   * `streakDepois`, e e dali que a regra nova continua.
   */
  private estadoDe(linha: { streakDepois: number } | undefined): EstadoSemanal {
    if (!linha) return ESTADO_INICIAL;
    return { streakSemanas: linha.streakDepois };
  }

  /** Dias distintos com treino contavel, agrupados por semana, numa consulta so. */
  private async diasPorSemana(userId: string, de: string, ate: string) {
    const dias = await this.db
      .selectDistinct({ dayKey: workoutSession.dayKey })
      .from(workoutSession)
      .where(
        and(
          eq(workoutSession.userId, userId),
          eq(workoutSession.status, 'COMPLETED'),
          gte(workoutSession.dayKey, de),
          lte(workoutSession.dayKey, ate),
        ),
      );

    const contagem = new Map<string, number>();
    for (const { dayKey } of dias) {
      const semana = inicioDaSemana(dayKey);
      contagem.set(semana, (contagem.get(semana) ?? 0) + 1);
    }
    return contagem;
  }

  private async ultimaFechada(userId: string) {
    const [ultima] = await this.db
      .select()
      .from(weeklyResult)
      .where(eq(weeklyResult.userId, userId))
      .orderBy(desc(weeklyResult.semanaInicio))
      .limit(1);
    return ultima;
  }

  /**
   * Fecha todas as semanas que ja acabaram e ainda nao tinham linha. A semana
   * corrente NUNCA e fechada: ela ainda esta sendo vivida.
   */
  async fecharPendentes(userId: string) {
    const timezone = await fusoDoUsuario(this.db, userId);
    let config = await this.config(userId);

    const semanaAtual = semanaDe(this.agora(), timezone).inicio;

    const ultima = await this.ultimaFechada(userId);
    let estado = this.estadoDe(ultima);

    let cursor: string;
    if (ultima) {
      cursor = somarDias(ultima.semanaInicio, 7);
    } else {
      // Sem historico: comeca na semana do primeiro treino contavel. Quem
      // nunca treinou nao tem semana para fechar.
      const [primeiro] = await this.db
        .select({ dayKey: workoutSession.dayKey })
        .from(workoutSession)
        .where(and(eq(workoutSession.userId, userId), eq(workoutSession.status, 'COMPLETED')))
        .orderBy(asc(workoutSession.dayKey))
        .limit(1);
      if (!primeiro) {
        // Nada a fechar -- mas a meta agendada ainda tem de entrar em vigor.
        config = await this.aplicarMetaAgendada(userId, config, semanaAtual);
        return { estado, config, timezone };
      }
      cursor = inicioDaSemana(primeiro.dayKey);
    }

    if (semanasEntre(cursor, semanaAtual) > MAX_SEMANAS_RETROATIVAS) {
      cursor = somarDias(semanaAtual, -7 * MAX_SEMANAS_RETROATIVAS);
      estado = ESTADO_INICIAL;
    }

    if (cursor >= semanaAtual) {
      config = await this.aplicarMetaAgendada(userId, config, semanaAtual);
      return { estado, config, timezone };
    }

    const contagem = await this.diasPorSemana(userId, cursor, somarDias(semanaAtual, -1));

    while (cursor < semanaAtual) {
      config = await this.aplicarMetaAgendada(userId, config, cursor);

      const { resultado, estado: novo } = fecharSemana(estado, {
        meta: config.meta,
        treinos: contagem.get(cursor) ?? 0,
      });

      try {
        // As colunas do congelamento e do reparo ficam com o default.
        await this.db.insert(weeklyResult).values({
          userId,
          semanaInicio: cursor,
          semanaFim: somarDias(cursor, 6),
          ...resultado,
        });
        estado = novo;
      } catch (e) {
        // Duas requisicoes fechando a mesma semana: a unicidade decide, e quem
        // perdeu adota o resultado de quem ganhou.
        if (!ehConflito(e)) throw e;

        const [gravada] = await this.db
          .select()
          .from(weeklyResult)
          .where(and(eq(weeklyResult.userId, userId), eq(weeklyResult.semanaInicio, cursor)));
        estado = this.estadoDe(gravada);
      }

      cursor = somarDias(cursor, 7);
    }

    config = await this.aplicarMetaAgendada(userId, config, semanaAtual);

    return { estado, config, timezone };
  }

  /** Estado da meta para a home: semana corrente + sequencia de semanas. */
  async resumo(userId: string) {
    const { estado, config, timezone } = await this.fecharPendentes(userId);
    const { inicio, fim } = semanaDe(this.agora(), timezone);

    const dias = await this.db
      .selectDistinct({ dayKey: workoutSession.dayKey })
      .from(workoutSession)
      .where(
        and(
          eq(workoutSession.userId, userId),
          eq(workoutSession.status, 'COMPLETED'),
          gte(workoutSession.dayKey, inicio),
          lte(workoutSession.dayKey, fim),
        ),
      );
    const treinos = dias.length;

    return {
      semana: { inicio, fim },
      meta: config.meta,
      treinos,
      faltam: Math.max(0, config.meta - treinos),
      cumprida: treinos >= config.meta,
      streakSemanas: estado.streakSemanas,
      metaAgendada: config.metaPendente !== null
        ? { meta: config.metaPendente, validaDe: config.metaValidaDe }
        : null,
      recomeco: await this.emRecomeco(userId, estado, treinos),
      limites: { metaMin: META_MIN, metaMax: META_MAX },
    };
  }

  /**
   * Modo recomeco: quatro semanas ou mais sem nenhum treino. So muda o tom da
   * tela, nenhum numero.
   */
  private async emRecomeco(userId: string, estado: EstadoSemanal, treinosDaSemana: number) {
    if (estado.streakSemanas > 0 || treinosDaSemana > 0) return false;

    const ultimas = await this.db
      .select({ treinos: weeklyResult.treinos })
      .from(weeklyResult)
      .where(eq(weeklyResult.userId, userId))
      .orderBy(desc(weeklyResult.semanaInicio))
      .limit(SEMANAS_DE_AUSENCIA);

    return ultimas.length >= SEMANAS_DE_AUSENCIA && ultimas.every((s) => s.treinos === 0);
  }

  /**
   * Troca a meta. Vale a partir da SEMANA SEGUINTE, sempre: mudar a da semana
   * corrente seria fabricar sucesso no domingo a noite.
   */
  async alterarMeta(userId: string, meta: number) {
    if (!metaValida(meta)) {
      throw erro(400, `A meta tem de ser de ${META_MIN} a ${META_MAX} treinos por semana`);
    }

    const timezone = await fusoDoUsuario(this.db, userId);
    const atual = await this.config(userId);
    const semanaAtual = semanaDe(this.agora(), timezone).inicio;

    // Voltar para a meta que ja vale e so cancelar o agendamento.
    const dados = atual.meta === meta
      ? { metaPendente: null, metaValidaDe: null }
      : { metaPendente: meta, metaValidaDe: somarDias(semanaAtual, 7) };

    const [salvo] = await this.db
      .update(weeklyGoal)
      .set(dados)
      .where(eq(weeklyGoal.userId, userId))
      .returning();

    return {
      meta: salvo.meta,
      metaAgendada: salvo.metaPendente !== null
        ? { meta: salvo.metaPendente, validaDe: salvo.metaValidaDe }
        : null,
    };
  }

  /** Semanas ja fechadas, da mais recente para a mais antiga. */
  async historico(userId: string, limite = 12) {
    await this.fecharPendentes(userId);

    const semanas = await this.db
      .select()
      .from(weeklyResult)
      .where(eq(weeklyResult.userId, userId))
      .orderBy(desc(weeklyResult.semanaInicio))
      .limit(Math.min(Math.max(limite, 1), 52));

    return semanas.map((s) => ({
      semanaInicio: s.semanaInicio,
      semanaFim: s.semanaFim,
      meta: s.meta,
      treinos: s.treinos,
      status: s.status,
      reparo: s.reparo,
      congelamentoUsado: s.congelamentoUsado,
      streakDepois: s.streakDepois,
    }));
  }
}
