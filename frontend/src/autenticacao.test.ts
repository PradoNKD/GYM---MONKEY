import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { ApiError, ErroDeRede } from "./api";

// O cliente de verdade e trocado por um falso; os erros sao os do proprio
// supabase-js, para a traducao ser testada contra o formato real.
const { authFalso, createClient } = vi.hoisted(() => {
  const authFalso = {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
  };
  return { authFalso, createClient: vi.fn(() => ({ auth: authFalso })) };
});

vi.mock("@supabase/supabase-js", async () => {
  const real = await vi.importActual<typeof import("@supabase/supabase-js")>("@supabase/supabase-js");
  return { ...real, createClient };
});

// As variaveis de ambiente ficam vazias nos testes (vite.config); aqui o
// modulo precisa delas para criar o cliente.
vi.stubEnv("VITE_SUPABASE_URL", "https://projeto.supabase.co");
vi.stubEnv("VITE_SUPABASE_ANON_KEY", "chave-publica");

const auth = await import("./autenticacao");

const erroDoAuth = (code: string, status = 400) =>
  new AuthApiError("mensagem em ingles", status, code);

describe("autenticacao", () => {
  beforeEach(() => {
    for (const f of Object.values(authFalso)) f.mockReset();
    authFalso.signOut.mockResolvedValue({ error: null });
  });

  it("cria o cliente uma vez so, guardando a sessao na chave do app", async () => {
    authFalso.getSession.mockResolvedValue({ data: { session: null } });

    await auth.tokenAtual();
    await auth.tokenAtual();

    expect(createClient).toHaveBeenCalledTimes(1);
    expect(createClient).toHaveBeenCalledWith(
      "https://projeto.supabase.co",
      "chave-publica",
      expect.objectContaining({
        auth: expect.objectContaining({ storageKey: "gym-monkey.sessao", autoRefreshToken: true }),
      }),
    );
  });

  describe("entrarComSenha", () => {
    it("devolve o token de acesso", async () => {
      authFalso.signInWithPassword.mockResolvedValue({
        data: { session: { access_token: "tk" } },
        error: null,
      });

      expect(await auth.entrarComSenha("f@x.com", "senha1234")).toBe("tk");
    });

    it("senha errada vira a mesma mensagem do Nest, como ApiError 401", async () => {
      authFalso.signInWithPassword.mockResolvedValue({
        data: { session: null },
        error: erroDoAuth("invalid_credentials"),
      });

      const erro = await auth.entrarComSenha("f@x.com", "errada").catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(ApiError);
      expect((erro as ApiError).message).toBe("E-mail ou senha invalidos");
      expect((erro as ApiError).status).toBe(401);
    });

    it("excesso de tentativas avisa para esperar", async () => {
      authFalso.signInWithPassword.mockResolvedValue({
        data: { session: null },
        error: erroDoAuth("over_request_rate_limit", 429),
      });

      await expect(auth.entrarComSenha("f@x.com", "x")).rejects.toThrow("Muitas tentativas");
    });

    it("sem rede vira ErroDeRede (a tela diz que nao conectou)", async () => {
      authFalso.signInWithPassword.mockResolvedValue({
        data: { session: null },
        error: new AuthRetryableFetchError("Failed to fetch", 0),
      });

      await expect(auth.entrarComSenha("f@x.com", "x")).rejects.toBeInstanceOf(ErroDeRede);
    });

    it("erro desconhecido do Auth passa adiante com o status", async () => {
      authFalso.signInWithPassword.mockResolvedValue({
        data: { session: null },
        error: erroDoAuth("algo_novo", 500),
      });

      const erro = await auth.entrarComSenha("f@x.com", "x").catch((e: unknown) => e);
      expect((erro as ApiError).status).toBe(500);
    });
  });

  describe("criarConta", () => {
    it("manda o nome nos metadados (o gatilho do banco le dali)", async () => {
      authFalso.signUp.mockResolvedValue({ data: { session: null }, error: null });

      await auth.criarConta("Fulano", "f@x.com", "senha1234");

      expect(authFalso.signUp).toHaveBeenCalledWith({
        email: "f@x.com",
        password: "senha1234",
        options: { data: { name: "Fulano" } },
      });
    });

    it("descarta a sessao que o Auth abre no cadastro: conta nova nao fica logada", async () => {
      authFalso.signUp.mockResolvedValue({
        data: { session: { access_token: "tk" } },
        error: null,
      });

      await auth.criarConta("Fulano", "f@x.com", "senha1234");

      expect(authFalso.signOut).toHaveBeenCalledWith({ scope: "local" });
    });

    it("e-mail em uso vira a mensagem do Nest", async () => {
      authFalso.signUp.mockResolvedValue({ data: {}, error: erroDoAuth("user_already_exists", 422) });

      await expect(auth.criarConta("F", "f@x.com", "senha1234")).rejects.toThrow(
        "Ja existe um usuario com este e-mail",
      );
    });

    it("senha fraca explica a regra", async () => {
      authFalso.signUp.mockResolvedValue({ data: {}, error: erroDoAuth("weak_password", 422) });

      await expect(auth.criarConta("F", "f@x.com", "abc")).rejects.toThrow(
        "minimo 8 caracteres, com letra e numero",
      );
    });
  });

  describe("sair e token", () => {
    it("sair so neste aparelho e nunca lanca (sem rede tambem limpa)", async () => {
      authFalso.signOut.mockRejectedValue(new Error("sem rede"));

      await expect(auth.sair()).resolves.toBeUndefined();
      expect(authFalso.signOut).toHaveBeenCalledWith({ scope: "local" });
    });

    it("tokenAtual devolve o token da sessao, ou null", async () => {
      authFalso.getSession.mockResolvedValueOnce({ data: { session: { access_token: "tk" } } });
      authFalso.getSession.mockResolvedValueOnce({ data: { session: null } });

      expect(await auth.tokenAtual()).toBe("tk");
      expect(await auth.tokenAtual()).toBeNull();
    });

    it("aoMudarSessao repassa evento e token, e devolve como cancelar", () => {
      const unsubscribe = vi.fn();
      authFalso.onAuthStateChange.mockImplementation((cb) => {
        cb("TOKEN_REFRESHED", { access_token: "novo" });
        return { data: { subscription: { unsubscribe } } };
      });
      const recebido = vi.fn();

      const cancelar = auth.aoMudarSessao(recebido);
      cancelar();

      expect(recebido).toHaveBeenCalledWith("TOKEN_REFRESHED", "novo");
      expect(unsubscribe).toHaveBeenCalled();
    });
  });
});
