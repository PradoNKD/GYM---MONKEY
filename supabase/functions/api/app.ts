// A API do Gym Monkey como uma Edge Function so (Fase 0, passo 5).
//
// Mesmas rotas do backend Nest, para o front mudar quase nada: so a URL base e
// o token, que passa a ser o do Supabase Auth. Uma funcao so, e nao uma por
// rota, porque varias leituras tambem escrevem (GET /sessions fecha sessoes
// abandonadas, semanas e conquistas) e dividem as mesmas regras.
//
// O Supabase entrega a requisicao com o nome da funcao no caminho
// (/api/health), dai o basePath. `criarApp` recebe banco, verificador de token
// e relogio prontos: index.ts monta os de verdade, os testes montam os deles.

import { sql } from 'drizzle-orm';
import { type Context, Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Db } from '../_shared/db/conexao.ts';
import { Role, SetKind, WorkoutType } from '../_shared/regras/enums.ts';
import { NOME_MAX, PESO_MAX_G, REPS_MAX, REPS_MIN, SERIES_MAX_POR_EXERCICIO } from '../_shared/regras/exercicios.ts';
import { ESFORCO_MAX, ESFORCO_MIN, MAX_TIPOS, NOTA_MAX, type RegistroEntrada } from '../_shared/regras/registro.ts';
import { META_MAX, META_MIN } from '../_shared/regras/semanas.ts';
import {
  type Ambiente,
  CONTA_PENDENTE,
  exigirContaAtiva,
  exigirLogin,
  exigirSupervisor,
  type VerificarToken,
} from './auth.ts';
import { erro, naoEncontrado, tratarErro } from './erros.ts';
import { type Relogio, relogioDoSistema } from './servicos/comum.ts';
import { Conquistas } from './servicos/conquistas.ts';
import { Exercicios, type SerieEntrada } from './servicos/exercicios.ts';
import { Semanas } from './servicos/semanas.ts';
import { Sessoes } from './servicos/sessoes.ts';
import { Usuarios } from './servicos/usuarios.ts';
import {
  booleano,
  dataIso,
  ehUuid,
  inteiro,
  lerCorpo,
  listaDe,
  listaDeObjetos,
  texto,
  umDe,
  uuidDoParametro,
  validar,
} from './validacao.ts';

export type Dependencias = {
  db: Db;
  verificarToken: VerificarToken;
  /** Origem do front, para o CORS. */
  frontendUrl: string;
  /** SHA do build no ar (ver versao.ts). */
  versao: string;
  /** Os testes congelam o tempo por aqui. */
  agora?: Relogio;
};

export function criarApp(deps: Dependencias) {
  const agora = deps.agora ?? relogioDoSistema;
  const semanas = new Semanas(deps.db, agora);
  const conquistas = new Conquistas(deps.db, agora);
  const sessoes = new Sessoes(deps.db, agora, semanas, conquistas);
  const exercicios = new Exercicios(deps.db);
  const usuarios = new Usuarios(deps.db);

  const app = new Hono<Ambiente>().basePath('/api');

  app.use('*', cors({ origin: deps.frontendUrl }));
  app.onError(tratarErro);
  app.notFound(naoEncontrado);

  const logado = exigirLogin(deps.db, deps.verificarToken);

  // Publico. Ping no banco: se o Postgres nao responder, 503.
  app.get('/health', async (c) => {
    try {
      await deps.db.execute(sql`select 1`);
    } catch {
      return c.json({ status: 'error', database: 'down' }, 503);
    }
    return c.json({ status: 'ok', database: 'up', version: deps.versao });
  });

  // Rota nova: o Nest devolvia o usuario no login, que agora e do Supabase
  // Auth. Conta ainda nao aprovada recebe 403 com o aviso.
  app.get('/auth/me', logado, (c) => {
    const u = c.get('usuario');
    if (!u.active) throw erro(403, CONTA_PENDENTE);
    return c.json({ id: u.id, name: u.name, email: u.email, role: u.role });
  });

  // Daqui para baixo, toda rota exige conta ativa ('/x/*' cobre '/x' tambem).
  for (const prefixo of ['/sessions/*', '/exercicios/*', '/users/*', '/time-entries/*']) {
    app.use(prefixo, logado, exigirContaAtiva);
  }
  app.use('/users/*', exigirSupervisor);

  const eu = (c: Context<Ambiente>) => c.get('usuario');
  const ehSupervisor = (c: Context<Ambiente>) => eu(c).role === Role.SUPERVISOR;

  // ---------------------------------------------------------------- sessoes

  // Historico paginado + resumo da home, ja calculados no servidor.
  app.get('/sessions', async (c) => {
    const bruto = c.req.query();
    const q = validar<{ cursor?: string; limite?: number }>(
      { ...bruto, ...(bruto.limite !== undefined ? { limite: Number(bruto.limite) } : {}) },
      {
        cursor: { opcional: true, checar: (v, campo) => (ehUuid(v) ? [] : [`${campo} must be a UUID`]) },
        limite: { opcional: true, checar: inteiro(1, 50) },
      },
    );
    return c.json(await sessoes.historicoComResumo(eu(c).id, q));
  });

  // Um botao so. Nao recebe horario: quem marca e o servidor.
  app.post('/sessions/toggle', async (c) => c.json(await sessoes.alternar(eu(c).id), 201));

  app.get('/sessions/semanas', async (c) => c.json(await semanas.historico(eu(c).id)));
  app.get('/sessions/mapa', async (c) => c.json(await sessoes.mapa(eu(c).id)));
  app.get('/sessions/conquistas', async (c) => c.json(await conquistas.listar(eu(c).id)));
  app.post('/sessions/conquistas/vistas', async (c) => c.json(await conquistas.marcarVistas(eu(c).id), 201));

  app.put('/sessions/meta', async (c) => {
    const dto = validar<{ meta: number }>(await lerCorpo(c.req.raw), {
      meta: { checar: inteiro(META_MIN, META_MAX) },
    });
    return c.json(await semanas.alterarMeta(eu(c).id, dto.meta));
  });

  app.patch('/sessions/:id', async (c) => {
    const id = uuidDoParametro(c.req.param('id'));
    const dto = validar<{ startedAt?: string; endedAt?: string; reason: string }>(await lerCorpo(c.req.raw), {
      startedAt: { opcional: true, checar: dataIso },
      endedAt: { opcional: true, checar: dataIso },
      reason: { checar: texto(3, 200) },
    });
    return c.json(await sessoes.corrigir(eu(c).id, id, dto, ehSupervisor(c)));
  });

  // Registro da Fase A: rotulo, fora da trava de correcao.
  app.patch('/sessions/:id/registro', async (c) => {
    const id = uuidDoParametro(c.req.param('id'));
    const dto = validar<RegistroEntrada>(await lerCorpo(c.req.raw), {
      workoutTypes: { opcional: true, aceitaNulo: true, checar: listaDe(Object.values(WorkoutType), MAX_TIPOS) },
      effort: { opcional: true, aceitaNulo: true, checar: inteiro(ESFORCO_MIN, ESFORCO_MAX) },
      note: { opcional: true, aceitaNulo: true, checar: texto(undefined, NOTA_MAX) },
    });
    return c.json(await sessoes.anotar(eu(c).id, id, dto));
  });

  app.get('/sessions/:id/corrections', async (c) => {
    const id = uuidDoParametro(c.req.param('id'));
    return c.json(await sessoes.correcoes(eu(c).id, id, ehSupervisor(c)));
  });

  // ------------------------------------------------------------- exercicios

  app.get('/exercicios', async (c) => c.json(await exercicios.sugestoes(eu(c).id)));

  app.get('/exercicios/:id/progressao', async (c) => {
    const id = uuidDoParametro(c.req.param('id'));
    return c.json(await exercicios.progressaoDe(eu(c).id, id));
  });

  app.get('/exercicios/:id/ultima-vez', async (c) => {
    const id = uuidDoParametro(c.req.param('id'));
    return c.json(await exercicios.ultimaVez(eu(c).id, id, c.req.query('ignorar')));
  });

  app.get('/exercicios/treino/:sessionId', async (c) => {
    const sessionId = uuidDoParametro(c.req.param('sessionId'));
    return c.json(await exercicios.doTreino(eu(c).id, sessionId));
  });

  app.put('/exercicios/treino/:sessionId', async (c) => {
    const sessionId = uuidDoParametro(c.req.param('sessionId'));
    const dto = validar<{ exercicio: string; series: SerieEntrada[] }>(await lerCorpo(c.req.raw), {
      exercicio: { checar: texto(1, NOME_MAX) },
      series: {
        checar: listaDeObjetos(SERIES_MAX_POR_EXERCICIO, {
          reps: { checar: inteiro(REPS_MIN, REPS_MAX) },
          pesoG: { aceitaNulo: true, checar: inteiro(0, PESO_MAX_G) },
          // Opcionais por causa da tela antiga em cache: sem eles, NORMAL e feita.
          tipo: { opcional: true, checar: umDe(Object.values(SetKind)) },
          feita: { opcional: true, checar: booleano },
        }),
      },
    });
    return c.json(await exercicios.salvarSeries(eu(c).id, sessionId, dto.exercicio, dto.series));
  });

  app.delete('/exercicios/treino/:sessionId/:exerciseId', async (c) => {
    const sessionId = uuidDoParametro(c.req.param('sessionId'));
    const exerciseId = uuidDoParametro(c.req.param('exerciseId'));
    return c.json(await exercicios.removerExercicio(eu(c).id, sessionId, exerciseId));
  });

  // ------------------------------------------------------- supervisor e legado

  app.get('/users', async (c) => c.json(await usuarios.listar()));

  app.patch('/users/:id', async (c) => {
    const id = uuidDoParametro(c.req.param('id'));
    const dto = validar<{ active?: boolean; role?: Role }>(await lerCorpo(c.req.raw), {
      active: { opcional: true, checar: booleano },
      role: { opcional: true, checar: umDe(Object.values(Role)) },
    });
    return c.json(await usuarios.alterarAcesso(eu(c).id, id, dto));
  });

  app.get('/time-entries', async (c) => c.json(await usuarios.pontoAntigo(eu(c).id)));

  return app;
}
