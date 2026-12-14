import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registrarAvisoDeExpiracao, registrarFonteDoToken } from "./sessao";
import {
  alterarMeta,
  alternarTreino,
  ApiError,
  atualizarUsuario,
  buscarEu,
  buscarSessoes,
  corrigirSessao,
  ErroDeRede,
  listarUsuarios,
  urlDaApi,
} from "./api";

const API_URL = "http://localhost:3000";

function respostaOk(body: unknown, status = 200) {
  return {
    ok: true,
    status,
    json: async () => body,
  } as Response;
}

function respostaErro(body: unknown, status = 400) {
  return {
    ok: false,
    status,
    json: async () => body,
  } as Response;
}

describe("urlDaApi", () => {
  const SUPABASE = "https://ref.supabase.co";

  it("sem VITE_API_URL, usa a funcao api do projeto Supabase", () => {
    expect(urlDaApi({ VITE_SUPABASE_URL: SUPABASE })).toBe(`${SUPABASE}/functions/v1/api`);
  });

  // O caso que quebrou o login depois do corte: no GitHub Actions a variavel
  // apagada chega como texto vazio, e o site passava a chamar a si mesmo.
  it("VITE_API_URL vazio conta como ausente", () => {
    expect(urlDaApi({ VITE_API_URL: "", VITE_SUPABASE_URL: SUPABASE })).toBe(
      `${SUPABASE}/functions/v1/api`,
    );
  });

  it("VITE_API_URL preenchido manda (proxy do modo mobile)", () => {
    expect(urlDaApi({ VITE_API_URL: "/api", VITE_SUPABASE_URL: SUPABASE })).toBe("/api");
  });

  it("sem nada, cai no backend local", () => {
    expect(urlDaApi({ VITE_API_URL: "", VITE_SUPABASE_URL: "" })).toBe("http://localhost:3000");
  });
});

describe("cutover para /sessions", () => {
  it("o modulo nao expoe mais as funcoes de /time-entries", async () => {
    // A tela nao fala mais com as rotas antigas. Elas seguem no ar como
    // auditoria, mas o frontend nao as usa -- e isto impede que voltem sem
    // alguem perceber.
    const api = await import("./api");

    expect(api).not.toHaveProperty("buscarHistorico");
    expect(api).not.toHaveProperty("alternarPonto");
    expect(api).not.toHaveProperty("editarRegistro");
    expect(api).not.toHaveProperty("excluirRegistro");
  });
});

describe("api", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("montagem da requisicao", () => {
    it("envia Content-Type json e o corpo serializado", async () => {
      fetchMock.mockResolvedValue(respostaOk({ meta: 4, metaAgendada: null }));

      await alterarMeta("meu-token", 4);

      expect(fetchMock).toHaveBeenCalledWith(
        `${API_URL}/sessions/meta`,
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ meta: 4 }),
          headers: expect.objectContaining({ "Content-Type": "application/json" }),
        }),
      );
    });

    it("buscarEu: GET /auth/me com Bearer (nome e papel vem daqui, nao do login)", async () => {
      fetchMock.mockResolvedValue(respostaOk({ id: "u1", name: "F", email: "f@x", role: "USER" }));

      const eu = await buscarEu("meu-token");

      expect(eu.name).toBe("F");
      expect(fetchMock).toHaveBeenCalledWith(
        `${API_URL}/auth/me`,
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: "Bearer meu-token" }),
        }),
      );
    });

    it("manda o token de AGORA (renovado), e nao o que a tela guardou", async () => {
      // O token do Supabase vale 1h. Abrir o app depois disso mandaria um
      // token vencido; a fonte registrada devolve o renovado.
      registrarFonteDoToken(async () => "token-renovado");
      fetchMock.mockResolvedValue(respostaOk({ itens: [] }));

      await buscarSessoes("token-velho");

      expect(fetchMock.mock.calls[0][1].headers).toMatchObject({
        Authorization: "Bearer token-renovado",
      });
      registrarFonteDoToken(null);
    });

    it("sem fonte registrada (ou fonte sem sessao), usa o token que recebeu", async () => {
      registrarFonteDoToken(async () => null);
      fetchMock.mockResolvedValue(respostaOk({ itens: [] }));

      await buscarSessoes("meu-token");

      expect(fetchMock.mock.calls[0][1].headers).toMatchObject({
        Authorization: "Bearer meu-token",
      });
      registrarFonteDoToken(null);
    });

    it("envia Bearer token nas rotas autenticadas", async () => {
      fetchMock.mockResolvedValue(respostaOk({ itens: [] }));

      await buscarSessoes("meu-token");

      expect(fetchMock).toHaveBeenCalledWith(
        `${API_URL}/sessions`,
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: "Bearer meu-token" }),
        }),
      );
    });

    it("monta a query de paginacao so com o que foi informado", async () => {
      fetchMock.mockResolvedValue(respostaOk({ itens: [] }));

      await buscarSessoes("t", { cursor: "abc", limite: 10 });
      expect(fetchMock).toHaveBeenLastCalledWith(
        `${API_URL}/sessions?cursor=abc&limite=10`,
        expect.anything(),
      );

      await buscarSessoes("t", { cursor: "abc" });
      expect(fetchMock).toHaveBeenLastCalledWith(
        `${API_URL}/sessions?cursor=abc`,
        expect.anything(),
      );
    });

    it("usa POST em /sessions/toggle e NAO manda horario", async () => {
      fetchMock.mockResolvedValue(respostaOk({ id: "1", status: "OPEN" }));

      await alternarTreino("meu-token");

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe(`${API_URL}/sessions/toggle`);
      expect(init.method).toBe("POST");
      // Quem marca o horario e o servidor: nada de timestamp no corpo.
      expect(init.body).toBeUndefined();
    });

    it("usa PATCH com motivo e horario ao corrigir a sessao", async () => {
      fetchMock.mockResolvedValue(respostaOk({ id: "abc" }));

      await corrigirSessao("meu-token", "abc", {
        endedAt: "2026-08-26T14:00:00.000Z",
        reason: "Esqueci de finalizar",
      });

      expect(fetchMock).toHaveBeenCalledWith(
        `${API_URL}/sessions/abc`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({
            endedAt: "2026-08-26T14:00:00.000Z",
            reason: "Esqueci de finalizar",
          }),
        }),
      );
    });

    it("listarUsuarios: GET /users com Bearer", async () => {
      fetchMock.mockResolvedValue(respostaOk([]));

      await listarUsuarios("sup-token");

      expect(fetchMock).toHaveBeenCalledWith(
        `${API_URL}/users`,
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: "Bearer sup-token" }),
        }),
      );
    });

    it("atualizarUsuario: PATCH /users/:id com o corpo e Bearer", async () => {
      fetchMock.mockResolvedValue(respostaOk({ id: "u1", active: true }));

      await atualizarUsuario("sup-token", "u1", { active: true });

      expect(fetchMock).toHaveBeenCalledWith(
        `${API_URL}/users/u1`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ active: true }),
          headers: expect.objectContaining({ Authorization: "Bearer sup-token" }),
        }),
      );
    });
  });

  describe("tratamento de resposta", () => {
    it("retorna o json quando a resposta e ok", async () => {
      const corpo = { itens: [{ id: "1", status: "COMPLETED" }], proximoCursor: null };
      fetchMock.mockResolvedValue(respostaOk(corpo));

      await expect(buscarSessoes("token")).resolves.toEqual(corpo);
    });

    it("retorna undefined em 204 sem tentar parsear o corpo", async () => {
      const json = vi.fn();
      fetchMock.mockResolvedValue({ ok: true, status: 204, json } as unknown as Response);

      // Nenhuma rota de sessao devolve 204 hoje, mas o helper precisa aguentar.
      await expect(buscarSessoes("token")).resolves.toBeUndefined();
      expect(json).not.toHaveBeenCalled();
    });
  });

  describe("tratamento de erro", () => {
    it("lanca ApiError com a mensagem E o status do servidor", async () => {
      // O status passou a viajar no erro porque quem decide se vale nova
      // tentativa precisa separar "o proxy ainda esta subindo a aplicacao"
      // (502/503/504) de "o servidor pensou e disse nao" (4xx). Sem ele, so
      // restaria adivinhar pelo texto da mensagem.
      fetchMock.mockResolvedValue(
        respostaErro({ message: "A meta tem de ser de 3 a 6 treinos por semana" }, 400),
      );

      const erro = await alterarMeta("token", 9).catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(ApiError);
      expect((erro as InstanceType<typeof ApiError>).message).toBe(
        "A meta tem de ser de 3 a 6 treinos por semana",
      );
      expect((erro as InstanceType<typeof ApiError>).status).toBe(400);
    });

    it("junta com virgula quando o servidor devolve lista de mensagens", async () => {
      fetchMock.mockResolvedValue(
        respostaErro(
          {
            message: [
              "meta must not be greater than 6",
              "property extra should not exist",
            ],
          },
          400,
        ),
      );

      await expect(alterarMeta("token", 9)).rejects.toThrow(
        "meta must not be greater than 6, property extra should not exist",
      );
    });

    it("usa mensagem padrao quando o corpo do erro nao e json valido", async () => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => {
          throw new Error("nao e json");
        },
      } as unknown as Response);

      await expect(buscarSessoes("token")).rejects.toThrow(
        "Erro inesperado ao falar com o servidor",
      );
    });

    it("usa mensagem padrao quando o corpo do erro nao tem campo message", async () => {
      fetchMock.mockResolvedValue(respostaErro({ statusCode: 500 }, 500));

      await expect(buscarSessoes("token")).rejects.toThrow(
        "Erro inesperado ao falar com o servidor",
      );
    });

    it("o erro lancado e uma instancia de ApiError (usado para decidir a mensagem na UI)", async () => {
      fetchMock.mockResolvedValue(respostaErro({ message: "qualquer" }, 400));

      await expect(buscarSessoes("token")).rejects.toBeInstanceOf(ApiError);
    });

    it("falha de transporte vira ErroDeRede, nao ApiError", async () => {
      // Sao categorias diferentes de proposito: ApiError e resposta que o
      // servidor PENSOU; ErroDeRede e nao ter havido resposta nenhuma. Insistir
      // faz sentido na segunda e nao na primeira.
      fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

      const promessa = buscarSessoes("token");

      await expect(promessa).rejects.toThrow("Failed to fetch");
      await expect(promessa).rejects.toBeInstanceOf(ErroDeRede);
      await expect(promessa).rejects.not.toBeInstanceOf(ApiError);
    });
  });
});

describe("aviso de sessao expirada", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let avisado: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    avisado = vi.fn<() => void>();
    registrarAvisoDeExpiracao(avisado);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    registrarAvisoDeExpiracao(null);
  });

  it("401 numa rota que mandou cracha avisa que a sessao caiu", async () => {
    fetchMock.mockResolvedValue(respostaErro({ message: "Unauthorized" }, 401));

    await buscarSessoes("token-vencido").catch(() => {});

    expect(avisado).toHaveBeenCalledTimes(1);
  });

  it("outros erros com cracha nao mexem na sessao", async () => {
    // Derrubar a sessao por um 400 ou um 503 expulsaria a pessoa por um
    // problema que nao tem nada a ver com o cracha dela.
    for (const status of [400, 403, 500, 503]) {
      fetchMock.mockResolvedValue(respostaErro({ message: "x" }, status));
      await buscarSessoes("token-bom").catch(() => {});
    }

    expect(avisado).not.toHaveBeenCalled();
  });

  it("resposta boa nao avisa nada", async () => {
    fetchMock.mockResolvedValue(respostaOk({ itens: [] }));

    await buscarSessoes("token-bom");

    expect(avisado).not.toHaveBeenCalled();
  });
});
