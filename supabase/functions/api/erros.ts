// Erros no mesmo formato do Nest ({ statusCode, message, error }), porque o
// front le `message` para mostrar na tela e trata 401 como "sessao acabou".
// Mudar o formato aqui obrigaria mudar o api.ts do front junto.

import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

const NOMES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

/** `throw erro(403, 'mensagem')` dentro de uma rota ou middleware. */
export function erro(status: ContentfulStatusCode, mensagem?: string | string[]) {
  const message = mensagem ?? NOMES[status] ?? 'Erro';
  const corpo = mensagem === undefined
    ? { statusCode: status, message }
    : { statusCode: status, message, error: NOMES[status] ?? 'Erro' };

  return new HTTPException(status, { res: Response.json(corpo, { status }) });
}

export function tratarErro(err: Error, c: Context) {
  if (err instanceof HTTPException) return err.getResponse();

  // Erro inesperado: o detalhe vai para o log da funcao, nunca para o cliente.
  console.error(err);
  return c.json({ statusCode: 500, message: 'Internal server error' }, 500);
}

export function naoEncontrado(c: Context) {
  return c.json(
    { statusCode: 404, message: `Cannot ${c.req.method} ${c.req.path}`, error: 'Not Found' },
    404,
  );
}
