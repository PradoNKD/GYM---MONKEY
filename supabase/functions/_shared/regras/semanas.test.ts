import { describe, it } from '@std/testing/bdd';
import { expect } from '@std/expect';
import { WeekStatus } from './enums.ts';
import { ESTADO_INICIAL, EstadoSemanal, fecharSemana, metaValida } from './semanas.ts';

function comEstado(parcial: Partial<EstadoSemanal>): EstadoSemanal {
  return { ...ESTADO_INICIAL, ...parcial };
}

/** Encadeia varias semanas, como o fechamento preguicoso faz de verdade. */
function rodar(inicial: EstadoSemanal, semanas: { meta: number; treinos: number }[]) {
  let estado = inicial;
  const resultados = semanas.map((s) => {
    const passo = fecharSemana(estado, s);
    estado = passo.estado;
    return passo.resultado;
  });

  return { estado, resultados };
}

describe('metaValida', () => {
  it('aceita de 3 a 6', () => {
    expect(metaValida(3)).toBe(true);
    expect(metaValida(6)).toBe(true);
  });

  it('recusa fora da faixa e nao-inteiros', () => {
    expect(metaValida(2)).toBe(false);
    expect(metaValida(7)).toBe(false);
    expect(metaValida(3.5)).toBe(false);
  });
});

describe('fecharSemana', () => {
  it('comeca do zero', () => {
    expect(ESTADO_INICIAL).toEqual({ streakSemanas: 0 });
  });

  describe('cumpriu a meta', () => {
    it('avanca a streak', () => {
      const { resultado, estado } = fecharSemana(comEstado({ streakSemanas: 2 }), {
        meta: 3,
        treinos: 3,
      });

      expect(resultado.status).toBe(WeekStatus.CUMPRIDA);
      expect(resultado.streakAntes).toBe(2);
      expect(resultado.streakDepois).toBe(3);
      expect(estado.streakSemanas).toBe(3);
    });

    it('treinar acima da meta nao vale streak dobrada', () => {
      const { estado } = fecharSemana(comEstado({ streakSemanas: 1 }), {
        meta: 3,
        treinos: 6,
      });

      expect(estado.streakSemanas).toBe(2);
    });

    it('a primeira semana cumprida vale 1', () => {
      const { estado } = fecharSemana(ESTADO_INICIAL, { meta: 4, treinos: 4 });
      expect(estado.streakSemanas).toBe(1);
    });
  });

  describe('nao cumpriu a meta', () => {
    // Sem congelamento desde 2026-12-03: nao ha mais semana que "segura" a
    // sequencia. Ficou a um treino da meta, zera igual.
    it('zera a streak, mesmo faltando um treino so', () => {
      const { resultado, estado } = fecharSemana(comEstado({ streakSemanas: 5 }), {
        meta: 3,
        treinos: 2,
      });

      expect(resultado.status).toBe(WeekStatus.PERDIDA);
      expect(resultado.streakAntes).toBe(5);
      expect(resultado.streakDepois).toBe(0);
      expect(estado.streakSemanas).toBe(0);
    });

    it('semana vazia sem streak continua em zero', () => {
      const { resultado, estado } = fecharSemana(ESTADO_INICIAL, { meta: 3, treinos: 0 });

      expect(resultado.status).toBe(WeekStatus.PERDIDA);
      expect(estado.streakSemanas).toBe(0);
    });

    it('nunca produz CONGELADA', () => {
      const { resultados } = rodar(comEstado({ streakSemanas: 8 }), [
        { meta: 3, treinos: 0 },
        { meta: 3, treinos: 1 },
        { meta: 3, treinos: 2 },
      ]);

      expect(resultados.map((r) => r.status)).not.toContain(WeekStatus.CONGELADA);
    });
  });

  describe('sem reparo', () => {
    // Ate 2026-12-03, meta + 1 na semana seguinte a uma PERDIDA devolvia a
    // sequencia antiga. Agora a semana seguinte recomeca do 1, faca quantos
    // treinos fizer.
    it('meta + 1 depois de uma semana perdida recomeca do 1', () => {
      const { estado, resultados } = rodar(comEstado({ streakSemanas: 6 }), [
        { meta: 3, treinos: 1 },
        { meta: 3, treinos: 4 },
      ]);

      expect(resultados[0].status).toBe(WeekStatus.PERDIDA);
      expect(resultados[1].streakDepois).toBe(1);
      expect(estado.streakSemanas).toBe(1);
    });
  });

  describe('sequencias encadeadas', () => {
    it('cumprida, cumprida, perdida, cumprida', () => {
      const { estado, resultados } = rodar(comEstado({ streakSemanas: 3 }), [
        { meta: 3, treinos: 3 },
        { meta: 4, treinos: 5 },
        { meta: 4, treinos: 3 },
        { meta: 4, treinos: 4 },
      ]);

      expect(resultados.map((r) => r.streakDepois)).toEqual([4, 5, 0, 1]);
      expect(estado.streakSemanas).toBe(1);
    });

    it('quatro semanas vazias zeram na primeira e ficam em zero', () => {
      const { estado, resultados } = rodar(
        comEstado({ streakSemanas: 3 }),
        Array.from({ length: 4 }, () => ({ meta: 3, treinos: 0 })),
      );

      expect(resultados.map((r) => r.status)).toEqual(Array(4).fill(WeekStatus.PERDIDA));
      expect(resultados.map((r) => r.streakDepois)).toEqual([0, 0, 0, 0]);
      expect(estado.streakSemanas).toBe(0);
    });
  });

  describe('determinismo', () => {
    // E o que torna o fechamento preguicoso seguro: refazer o calculo da mesma
    // semana com o mesmo estado nao pode dar outro resultado.
    it('repetir o mesmo fechamento da o mesmo resultado', () => {
      const entrada = { meta: 3, treinos: 3 };
      const estado = comEstado({ streakSemanas: 2 });

      expect(fecharSemana(estado, entrada)).toEqual(fecharSemana(estado, entrada));
    });

    it('nao muda o estado recebido', () => {
      const estado = comEstado({ streakSemanas: 2 });
      const copia = { ...estado };

      fecharSemana(estado, { meta: 3, treinos: 0 });

      expect(estado).toEqual(copia);
    });
  });
});
