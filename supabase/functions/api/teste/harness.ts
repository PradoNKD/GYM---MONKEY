// Harness dos testes e2e da funcao `api`, no lugar do que o Nest usava:
//
// | Nest (backend/test)                    | Aqui                                  |
// |----------------------------------------|---------------------------------------|
// | Test.createTestingModule + supertest   | `api.get/post/put/patch/delete`       |
// | jwt.sign({ sub }) / POST /auth/login   | `novoUsuario()` ja devolve o token    |
// | prisma.user.create                     | `novoUsuario()` (auth.users + gatilho)|
// | Service com `agora()` sobrescrito      | `relogio.em(iso)` / `avancarMin(n)`   |
// | expect(...).rejects.toThrow(BadRequest)| `await falhaCom(promessa, 400)`       |
//
// O banco e recriado das migrations por `prepararBanco` (TEST_DATABASE_URL).

import { expect } from '@std/expect';
import { eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { profiles } from '../../_shared/db/schema.ts';
import type { Role } from '../../_shared/regras/enums.ts';
import { criarApp } from '../app.ts';
import { Conquistas } from '../servicos/conquistas.ts';
import { Exercicios } from '../servicos/exercicios.ts';
import { Semanas } from '../servicos/semanas.ts';
import { Sessoes } from '../servicos/sessoes.ts';
import { Usuarios } from '../servicos/usuarios.ts';
import { criarUsuario, prepararBanco } from './banco.ts';
import { chavesDeTeste } from './tokens.ts';

// `any` como o `res.body` do supertest: os testes leem campos a vontade.
// deno-lint-ignore no-explicit-any
export type Resposta = { status: number; body: any; headers: Headers };

/**
 * Relogio controlavel e compartilhado por app e servicos (como o `Relogio` dos
 * testes do Nest). Sem `em()`, segue a hora real.
 */
export class Relogio {
  instante: Date | null = null;
  agora = (): Date => this.instante ?? new Date();
  em(iso: string) {
    this.instante = new Date(iso);
  }
  avancarMin(min: number) {
    this.instante = new Date(this.agora().getTime() + min * 60000);
  }
  real() {
    this.instante = null;
  }
}

export async function montar() {
  const banco = await prepararBanco();
  const chaves = await chavesDeTeste();
  const relogio = new Relogio();
  const db = banco.db;

  const app = criarApp({
    db,
    verificarToken: chaves.verificarToken,
    frontendUrl: 'http://localhost:5173',
    versao: 'teste',
    agora: relogio.agora,
  });

  async function pedir(metodo: string, caminho: string, token?: string, corpo?: unknown): Promise<Resposta> {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';

    const res = await app.request(`/api${caminho}`, {
      method: metodo,
      headers,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const texto = await res.text();
    let body: unknown = texto;
    try {
      body = texto ? JSON.parse(texto) : {};
    } catch { /* corpo nao-JSON fica como texto */ }
    return { status: res.status, body, headers: res.headers };
  }

  /** Mesmos caminhos do Nest, sem o prefixo /api. */
  const api = {
    get: (caminho: string, token?: string) => pedir('GET', caminho, token),
    post: (caminho: string, token?: string, corpo?: unknown) => pedir('POST', caminho, token, corpo),
    put: (caminho: string, token?: string, corpo?: unknown) => pedir('PUT', caminho, token, corpo),
    patch: (caminho: string, token?: string, corpo?: unknown) => pedir('PATCH', caminho, token, corpo),
    delete: (caminho: string, token?: string) => pedir('DELETE', caminho, token),
  };

  let contador = 0;

  /** Cria a pessoa como o Supabase cria (auth.users -> gatilho -> perfil) e assina o token dela. */
  async function novoUsuario(
    opcoes: { papel?: Role; ativo?: boolean; timezone?: string; nome?: string; email?: string } = {},
  ) {
    contador++;
    const email = opcoes.email ?? `e2e-${Date.now()}-${contador}-${Math.random().toString(36).slice(2, 8)}@example.com`;
    const id = await criarUsuario(db, {
      nome: opcoes.nome ?? 'Fulano',
      email,
      ativo: opcoes.ativo ?? true,
      papel: opcoes.papel ?? 'USER',
    });
    if (opcoes.timezone) {
      await db.update(profiles).set({ timezone: opcoes.timezone }).where(eq(profiles.id, id));
    }
    return { id, email, token: await chaves.assinar(id) };
  }

  // Servicos com o mesmo relogio do app, para os testes que chamam direto.
  const semanas = new Semanas(db, relogio.agora);
  const conquistas = new Conquistas(db, relogio.agora);
  const sessoes = new Sessoes(db, relogio.agora, semanas, conquistas);
  const exercicios = new Exercicios(db);
  const usuarios = new Usuarios(db);

  return {
    db,
    app,
    api,
    relogio,
    chaves,
    novoUsuario,
    servicos: { semanas, conquistas, sessoes, exercicios, usuarios },
    fechar: banco.fechar,
  };
}

/** O `rejects.toThrow(BadRequestException)` do Nest: erro HTTP com esse status. */
export async function falhaCom(promessa: Promise<unknown>, status: number, mensagem?: RegExp) {
  let capturado: unknown;
  try {
    await promessa;
  } catch (e) {
    capturado = e;
  }
  expect(capturado).toBeInstanceOf(HTTPException);
  const e = capturado as HTTPException;
  expect(e.status).toBe(status);
  if (mensagem) {
    const corpo = await e.getResponse().json();
    const texto = Array.isArray(corpo.message) ? corpo.message.join(', ') : String(corpo.message);
    expect(texto).toMatch(mensagem);
  }
}
