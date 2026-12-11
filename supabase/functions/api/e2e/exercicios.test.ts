// Porte de backend/test/exercicios.e2e-spec.ts: o servico de exercicios
// chamado direto, com o banco recriado das migrations.

import { afterAll, beforeAll, describe, it } from '@std/testing/bdd';
import { expect } from '@std/expect';
import { count, eq } from 'drizzle-orm';
import { sessionCorrection, workoutSession } from '../../_shared/db/schema.ts';
import { SessionStatus } from '../../_shared/regras/enums.ts';
import { falhaCom, montar } from '../teste/harness.ts';
import type { SerieEntrada } from '../servicos/exercicios.ts';

describe('ExerciciosService (e2e)', () => {
  let t: Awaited<ReturnType<typeof montar>>;

  beforeAll(async () => {
    t = await montar();
  });

  afterAll(async () => {
    await t.fechar();
  });

  const novoUsuario = () => t.novoUsuario({ nome: 'Fulano', ativo: true });
  const exercicios = () => t.servicos.exercicios;

  async function sessao(userId: string, dia: string, status: SessionStatus = SessionStatus.COMPLETED) {
    const inicio = new Date(`${dia}T15:00:00Z`);
    const [criada] = await t.db
      .insert(workoutSession)
      .values({
        userId,
        startedAt: inicio,
        endedAt: new Date(inicio.getTime() + 60 * 60000),
        durationMin: 60,
        status,
        dayKey: dia,
      })
      .returning();
    return criada;
  }

  const s = (reps: number, pesoG: number | null): SerieEntrada => ({ reps, pesoG });

  describe('o catalogo se constroi sozinho', () => {
    it('o primeiro nome digitado vira exercicio', async () => {
      const u = await novoUsuario();
      const tr = await sessao(u.id, '2026-09-10');

      await exercicios().salvarSeries(u.id, tr.id, 'Supino reto', [s(10, 40000)]);

      const { exercicios: lista } = await exercicios().sugestoes(u.id);
      expect(lista).toHaveLength(1);
      expect(lista[0].nome).toBe('Supino reto');
    });

    // O coracao da Fase B: se isto falhar, o grafico se parte em varias linhas
    // com o mesmo nome e o dado fica inutil.
    it('caixa e acento diferentes NAO criam exercicio novo', async () => {
      const u = await novoUsuario();
      const a = await sessao(u.id, '2026-09-10');
      const b = await sessao(u.id, '2026-09-11');
      const c = await sessao(u.id, '2026-09-12');

      await exercicios().salvarSeries(u.id, a.id, 'Tríceps testa', [s(10, 20000)]);
      await exercicios().salvarSeries(u.id, b.id, 'TRICEPS TESTA', [s(10, 20000)]);
      await exercicios().salvarSeries(u.id, c.id, '  triceps   testa ', [s(10, 20000)]);

      const { exercicios: lista } = await exercicios().sugestoes(u.id);
      expect(lista).toHaveLength(1);
      // Guarda o nome como foi escrito da PRIMEIRA vez.
      expect(lista[0].nome).toBe('Tríceps testa');
      expect(lista[0].series).toBe(3);
    });

    it('nomes de verdade diferentes viram exercicios diferentes', async () => {
      const u = await novoUsuario();
      const tr = await sessao(u.id, '2026-09-10');

      await exercicios().salvarSeries(u.id, tr.id, 'Supino reto', [s(10, 40000)]);
      await exercicios().salvarSeries(u.id, tr.id, 'Supino inclinado', [s(10, 30000)]);

      const { exercicios: lista } = await exercicios().sugestoes(u.id);
      expect(lista).toHaveLength(2);
    });

    it('o catalogo de um nao aparece para o outro', async () => {
      const a = await novoUsuario();
      const b = await novoUsuario();
      const tr = await sessao(a.id, '2026-09-10');

      await exercicios().salvarSeries(a.id, tr.id, 'Levantamento terra', [s(5, 80000)]);

      expect((await exercicios().sugestoes(b.id)).exercicios).toEqual([]);
    });

    it('sugestoes vem com os mais usados primeiro', async () => {
      const u = await novoUsuario();
      const tr = await sessao(u.id, '2026-09-10');

      await exercicios().salvarSeries(u.id, tr.id, 'Agachamento', [s(10, 60000), s(10, 60000)]);
      await exercicios().salvarSeries(u.id, tr.id, 'Panturrilha', [s(15, 30000)]);

      const { exercicios: lista } = await exercicios().sugestoes(u.id);
      expect(lista.map((e) => e.nome)).toEqual(['Agachamento', 'Panturrilha']);
    });
  });

  describe('salvar series', () => {
    // PUT idempotente: com sinal ruim na academia, repetir nao pode duplicar.
    it('salvar duas vezes substitui, nao acumula', async () => {
      const u = await novoUsuario();
      const tr = await sessao(u.id, '2026-09-10');

      await exercicios().salvarSeries(u.id, tr.id, 'Remada', [s(10, 40000), s(10, 40000)]);
      const r = await exercicios().salvarSeries(u.id, tr.id, 'Remada', [s(10, 40000)]);

      expect(r.exercicios[0].series).toHaveLength(1);
    });

    it('mandar lista vazia apaga o exercicio do treino', async () => {
      const u = await novoUsuario();
      const tr = await sessao(u.id, '2026-09-10');

      await exercicios().salvarSeries(u.id, tr.id, 'Remada', [s(10, 40000)]);
      const r = await exercicios().salvarSeries(u.id, tr.id, 'Remada', []);

      expect(r.exercicios).toEqual([]);
    });

    it('peso do corpo e null, e sobrevive a ida e volta', async () => {
      const u = await novoUsuario();
      const tr = await sessao(u.id, '2026-09-10');

      const r = await exercicios().salvarSeries(u.id, tr.id, 'Barra fixa', [s(8, null)]);

      expect(r.exercicios[0].series[0].pesoG).toBeNull();
    });

    // Editar e livre: nao existe trava de correcao aqui, de proposito.
    it('editar serie nao gasta correcao de sessao', async () => {
      const u = await novoUsuario();
      const tr = await sessao(u.id, '2026-09-10');

      for (let i = 0; i < 5; i++) {
        await exercicios().salvarSeries(u.id, tr.id, 'Rosca', [s(10, 10000 + i * 1000)]);
      }

      const [{ correcoes }] = await t.db
        .select({ correcoes: count() })
        .from(sessionCorrection)
        .where(eq(sessionCorrection.sessionId, tr.id));
      expect(correcoes).toBe(0);
    });

    it('funciona com o treino ainda ABERTO', async () => {
      const u = await novoUsuario();
      const tr = await sessao(u.id, '2026-09-10', SessionStatus.OPEN);

      const r = await exercicios().salvarSeries(u.id, tr.id, 'Supino', [s(10, 40000)]);

      expect(r.exercicios).toHaveLength(1);
    });

    it('nao escreve no treino de outra pessoa', async () => {
      const a = await novoUsuario();
      const b = await novoUsuario();
      const tr = await sessao(a.id, '2026-09-10');

      await falhaCom(exercicios().salvarSeries(b.id, tr.id, 'Supino', [s(10, 40000)]), 404);
    });

    const recusados: [string, SerieEntrada[]][] = [
      ['reps zero', [{ reps: 0, pesoG: 40000 }]],
      ['reps demais', [{ reps: 9999, pesoG: 40000 }]],
      ['carga absurda', [{ reps: 10, pesoG: 99_000_000 }]],
      ['carga negativa', [{ reps: 10, pesoG: -1 }]],
    ];
    for (const [caso, series] of recusados) {
      it(`recusa ${caso}`, async () => {
        const u = await novoUsuario();
        const tr = await sessao(u.id, '2026-09-10');

        await expect(exercicios().salvarSeries(u.id, tr.id, 'Supino', series)).rejects.toThrow();
      });
    }

    it('recusa exercicio sem nome', async () => {
      const u = await novoUsuario();
      const tr = await sessao(u.id, '2026-09-10');

      await expect(exercicios().salvarSeries(u.id, tr.id, '   ', [s(10, 40000)])).rejects.toThrow();
    });
  });

  describe('progressao', () => {
    it('um ponto por dia, com carga maxima e volume', async () => {
      const u = await novoUsuario();
      const a = await sessao(u.id, '2026-09-03');
      const b = await sessao(u.id, '2026-09-10');

      await exercicios().salvarSeries(u.id, a.id, 'Supino', [s(10, 37500), s(10, 37500)]);
      await exercicios().salvarSeries(u.id, b.id, 'Supino', [s(10, 40000), s(8, 42500)]);

      const { id } = (await exercicios().sugestoes(u.id)).exercicios[0];
      const r = await exercicios().progressaoDe(u.id, id);

      expect(r.pontos).toEqual([
        { dia: '2026-09-03', cargaMaxG: 37500, volumeG: 750_000, series: 2 },
        { dia: '2026-09-10', cargaMaxG: 42500, volumeG: 740_000, series: 2 },
      ]);
      expect(r.recorde).toEqual({ dia: '2026-09-10', pesoG: 42500 });
    });

    // Treino descartado por curto demais nao pode empurrar linha no grafico.
    it('so conta treino contavel', async () => {
      const u = await novoUsuario();
      const bom = await sessao(u.id, '2026-09-03');
      // SHORT = fechada abaixo da duracao minima. `ehContabil` so aceita
      // COMPLETED, e o grafico segue a mesma regra.
      const curto = await sessao(u.id, '2026-09-10', SessionStatus.SHORT);

      await exercicios().salvarSeries(u.id, bom.id, 'Supino', [s(10, 40000)]);
      await exercicios().salvarSeries(u.id, curto.id, 'Supino', [s(10, 99000)]);

      const { id } = (await exercicios().sugestoes(u.id)).exercicios[0];
      const r = await exercicios().progressaoDe(u.id, id);

      expect(r.pontos).toHaveLength(1);
      expect(r.recorde?.pesoG).toBe(40000);
    });

    it('nao devolve progressao de exercicio de outra pessoa', async () => {
      const a = await novoUsuario();
      const b = await novoUsuario();
      const tr = await sessao(a.id, '2026-09-10');
      await exercicios().salvarSeries(a.id, tr.id, 'Supino', [s(10, 40000)]);
      const { id } = (await exercicios().sugestoes(a.id)).exercicios[0];

      await falhaCom(exercicios().progressaoDe(b.id, id), 404);
    });
  });

  describe('ultima vez (a base do repetir)', () => {
    it('devolve as series do treino anterior', async () => {
      const u = await novoUsuario();
      const antes = await sessao(u.id, '2026-09-03');
      await exercicios().salvarSeries(u.id, antes.id, 'Supino', [s(10, 40000), s(8, 42500)]);

      const { id } = (await exercicios().sugestoes(u.id)).exercicios[0];
      const r = await exercicios().ultimaVez(u.id, id);

      expect(r.dia).toBe('2026-09-03');
      expect(r.series).toEqual([s(10, 40000), s(8, 42500)]);
    });

    // Sem isso, assim que a primeira serie de hoje fosse salva a sugestao
    // viraria um espelho do que acabou de ser digitado.
    it('ignora o treino em andamento quando pedido', async () => {
      const u = await novoUsuario();
      const antes = await sessao(u.id, '2026-09-03');
      const hoje = await sessao(u.id, '2026-09-10', SessionStatus.OPEN);

      await exercicios().salvarSeries(u.id, antes.id, 'Supino', [s(10, 40000)]);
      await exercicios().salvarSeries(u.id, hoje.id, 'Supino', [s(10, 50000)]);

      const { id } = (await exercicios().sugestoes(u.id)).exercicios[0];
      const r = await exercicios().ultimaVez(u.id, id, hoje.id);

      expect(r.dia).toBe('2026-09-03');
      expect(r.series).toEqual([s(10, 40000)]);
    });

    it('exercicio estreando nao tem ultima vez', async () => {
      const u = await novoUsuario();
      const tr = await sessao(u.id, '2026-09-10');
      await exercicios().salvarSeries(u.id, tr.id, 'Supino', [s(10, 40000)]);
      const { id } = (await exercicios().sugestoes(u.id)).exercicios[0];

      const r = await exercicios().ultimaVez(u.id, id, tr.id);

      expect(r).toEqual({ dia: null, series: [] });
    });
  });

  it('remover exercicio tira so ele do treino', async () => {
    const u = await novoUsuario();
    const tr = await sessao(u.id, '2026-09-10');
    await exercicios().salvarSeries(u.id, tr.id, 'Supino', [s(10, 40000)]);
    await exercicios().salvarSeries(u.id, tr.id, 'Remada', [s(10, 30000)]);
    const supino = (await exercicios().sugestoes(u.id)).exercicios.find((e) => e.nome === 'Supino')!;

    const r = await exercicios().removerExercicio(u.id, tr.id, supino.id);

    expect(r.exercicios.map((e) => e.nome)).toEqual(['Remada']);
    // O exercicio continua no catalogo -- tirar do treino nao e esquecer o nome.
    expect((await exercicios().sugestoes(u.id)).exercicios).toHaveLength(2);
  });
});
