// Validacao de corpo, query e parametro -- o que o ValidationPipe e o
// ParseUUIDPipe faziam no Nest, com as mesmas regras:
//
// - campo que o DTO nao conhece -> 400 ("property x should not exist"), como o
//   `forbidNonWhitelisted`;
// - todos os erros juntos numa lista em `message`, que o front junta com ", ";
// - mensagens no texto do class-validator, para o front nao notar a troca.

import { erro } from './erros.ts';

type Checagem = (valor: unknown, campo: string) => string[];

export type Campo = {
  checar: Checagem;
  opcional?: boolean;
  /** `null` e valor valido (o front usa para LIMPAR um campo). */
  aceitaNulo?: boolean;
};

const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REGEX_ISO = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

export const ehUuid = (v: unknown): v is string => typeof v === 'string' && REGEX_UUID.test(v);

// ---- checagens (combinaveis) ----

export const inteiro = (min?: number, max?: number): Checagem => (v, c) => {
  if (typeof v !== 'number' || !Number.isInteger(v)) {
    const erros = [`${c} must be an integer number`];
    if (min !== undefined) erros.push(`${c} must not be less than ${min}`);
    if (max !== undefined) erros.push(`${c} must not be greater than ${max}`);
    return erros;
  }
  if (min !== undefined && v < min) return [`${c} must not be less than ${min}`];
  if (max !== undefined && v > max) return [`${c} must not be greater than ${max}`];
  return [];
};

export const texto = (min?: number, max?: number): Checagem => (v, c) => {
  if (typeof v !== 'string') return [`${c} must be a string`];
  if (min !== undefined && v.length < min) return [`${c} must be longer than or equal to ${min} characters`];
  if (max !== undefined && v.length > max) return [`${c} must be shorter than or equal to ${max} characters`];
  return [];
};

export const dataIso: Checagem = (v, c) =>
  typeof v === 'string' && REGEX_ISO.test(v) && !Number.isNaN(new Date(v).getTime())
    ? []
    : [`${c} must be a valid ISO 8601 date string`];

export const booleano: Checagem = (v, c) => typeof v === 'boolean' ? [] : [`${c} must be a boolean value`];

export const umDe = (valores: readonly string[]): Checagem => (v, c) =>
  typeof v === 'string' && valores.includes(v)
    ? []
    : [`${c} must be one of the following values: ${valores.join(', ')}`];

export const listaDe = (valores: readonly string[], maximo: number): Checagem => (v, c) => {
  if (!Array.isArray(v)) return [`${c} must be an array`];
  const erros: string[] = [];
  if (v.length > maximo) erros.push(`${c} must contain no more than ${maximo} elements`);
  if (v.some((x) => typeof x !== 'string' || !valores.includes(x))) {
    erros.push(`each value in ${c} must be one of the following values: ${valores.join(', ')}`);
  }
  return erros;
};

/** Lista de objetos, cada um validado pelo seu proprio conjunto de campos. */
export const listaDeObjetos = (maximo: number, campos: Record<string, Campo>): Checagem => (v, c) => {
  if (!Array.isArray(v)) return [`${c} must be an array`];
  const erros: string[] = [];
  if (v.length > maximo) erros.push(`${c} must contain no more than ${maximo} elements`);
  v.forEach((item, i) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      erros.push(`nested property ${c} must be either object or array`);
      return;
    }
    for (const msg of errosDe(item as Record<string, unknown>, campos)) erros.push(`${c}.${i}.${msg}`);
  });
  return erros;
};

// ---- aplicacao ----

function errosDe(obj: Record<string, unknown>, campos: Record<string, Campo>): string[] {
  const erros: string[] = [];

  for (const chave of Object.keys(obj)) {
    if (!(chave in campos)) erros.push(`property ${chave} should not exist`);
  }

  for (const [chave, campo] of Object.entries(campos)) {
    const valor = obj[chave];
    if (valor === undefined && campo.opcional) continue;
    if (valor === null && campo.aceitaNulo) continue;
    erros.push(...campo.checar(valor, chave));
  }

  return erros;
}

/** Valida e devolve o objeto ja tipado; 400 com todos os erros se algo falhar. */
export function validar<T>(entrada: unknown, campos: Record<string, Campo>): T {
  // Corpo ausente vale como objeto vazio, como no Nest.
  const obj = entrada === undefined || entrada === null ? {} : entrada;

  if (typeof obj !== 'object' || Array.isArray(obj)) {
    throw erro(400, ['an unknown value was passed to the validate function']);
  }

  const erros = errosDe(obj as Record<string, unknown>, campos);
  if (erros.length > 0) throw erro(400, erros);

  return obj as T;
}

/** O ParseUUIDPipe do Nest. */
export function uuidDoParametro(valor: string): string {
  if (!ehUuid(valor)) throw erro(400, 'Validation failed (uuid is expected)');
  return valor;
}

/** Le o JSON do corpo; corpo vazio vira undefined, JSON quebrado vira 400. */
export async function lerCorpo(req: Request): Promise<unknown> {
  const bruto = await req.text();
  if (bruto.trim() === '') return undefined;
  try {
    return JSON.parse(bruto);
  } catch {
    throw erro(400, 'Unexpected token in JSON body');
  }
}
