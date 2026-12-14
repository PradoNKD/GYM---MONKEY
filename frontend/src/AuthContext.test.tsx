import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AuthChangeEvent } from "@supabase/supabase-js";
import { AuthProvider, useAuth } from "./AuthContext";
import { avisarSessaoExpirada, tokenDeAgora } from "./sessao";

// O Supabase Auth fica de fora: este modulo e o unico que fala com ele.
vi.mock("./autenticacao", () => ({
  MENSAGEM_CADASTRO: "Conta criada! Aguarde aprovacao.",
  entrarComSenha: vi.fn(),
  criarConta: vi.fn(),
  sair: vi.fn(),
  tokenAtual: vi.fn(),
  aoMudarSessao: vi.fn(),
}));

vi.mock("./api", async () => {
  const real = await vi.importActual<typeof import("./api")>("./api");
  return { ...real, buscarEu: vi.fn() };
});

const auth = await import("./autenticacao");
const { buscarEu, ApiError } = await import("./api");

const CHAVE_USUARIO = "gym-monkey.usuario";

/** JWT de mentira: so o `sub` do payload importa aqui. */
function tokenDe(sub: string, marca = "a"): string {
  const meio = btoa(JSON.stringify({ sub, marca }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `cabecalho.${meio}.assinatura`;
}

const usuario = {
  id: "user-1",
  name: "Fulano",
  email: "fulano@example.com",
  role: "USER" as const,
};

const TOKEN = tokenDe("user-1");

/** Captura o callback que o provider registra no Auth, para simular eventos. */
let eventoDoAuth: (evento: AuthChangeEvent, token: string | null) => void = () => {};

function Sonda() {
  const { token, user, pronto, login, cadastrar, logout, sessaoExpirada } = useAuth();
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // O AuthScreen real envolve login/cadastrar em try/catch; a sonda faz o
  // mesmo para que uma rejeicao esperada nao vire unhandled rejection.
  const capturando = (acao: () => Promise<unknown>) => async () => {
    try {
      const r = await acao();
      if (r && typeof r === "object" && "message" in r) setAviso(String(r.message));
    } catch (error) {
      setErro((error as Error).message);
    }
  };

  return (
    <div>
      <span data-testid="pronto">{pronto ? "sim" : "nao"}</span>
      <span data-testid="token">{token ?? "sem-token"}</span>
      <span data-testid="user">{user?.name ?? "sem-user"}</span>
      <span data-testid="erro">{erro ?? "sem-erro"}</span>
      <span data-testid="aviso">{aviso ?? "sem-aviso"}</span>
      <span data-testid="expirada">{sessaoExpirada ? "sim" : "nao"}</span>
      <button onClick={capturando(() => login("fulano@example.com", "senha1234"))}>
        entrar
      </button>
      <button
        onClick={capturando(() => cadastrar("Fulano", "fulano@example.com", "senha1234"))}
      >
        cadastrar
      </button>
      <button onClick={logout}>sair</button>
    </div>
  );
}

async function renderizar() {
  render(
    <AuthProvider>
      <Sonda />
    </AuthProvider>,
  );
  await waitFor(() => expect(screen.getByTestId("pronto")).toHaveTextContent("sim"));
}

describe("AuthContext", () => {
  beforeEach(() => {
    vi.mocked(auth.entrarComSenha).mockReset();
    vi.mocked(auth.criarConta).mockReset().mockResolvedValue(undefined);
    vi.mocked(auth.sair).mockReset().mockResolvedValue(undefined);
    vi.mocked(auth.tokenAtual).mockReset().mockResolvedValue(null);
    vi.mocked(auth.aoMudarSessao).mockReset().mockImplementation((cb) => {
      eventoDoAuth = cb;
      return () => {};
    });
    vi.mocked(buscarEu).mockReset();
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe("estado inicial", () => {
    it("sem sessao guardada, abre deslogado", async () => {
      await renderizar();

      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
      expect(screen.getByTestId("user")).toHaveTextContent("sem-user");
    });

    it("so fica pronto depois de ler a sessao (o app nao pisca o login)", async () => {
      let liberar: (t: string | null) => void = () => {};
      vi.mocked(auth.tokenAtual).mockImplementation(
        () => new Promise((resolve) => { liberar = resolve; }),
      );
      render(
        <AuthProvider>
          <Sonda />
        </AuthProvider>,
      );

      expect(screen.getByTestId("pronto")).toHaveTextContent("nao");

      await act(async () => liberar(null));
      expect(screen.getByTestId("pronto")).toHaveTextContent("sim");
    });

    it("restaura a sessao guardada sem chamar o servidor", async () => {
      // Abrir o app nao pode depender da API acordada: nome e papel ficam
      // guardados desde o login.
      vi.mocked(auth.tokenAtual).mockResolvedValue(TOKEN);
      localStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));

      await renderizar();

      expect(screen.getByTestId("token")).toHaveTextContent(TOKEN);
      expect(screen.getByTestId("user")).toHaveTextContent("Fulano");
      expect(buscarEu).not.toHaveBeenCalled();
    });

    it("usuario guardado de OUTRA conta nao vale: pergunta ao servidor quem e", async () => {
      vi.mocked(auth.tokenAtual).mockResolvedValue(tokenDe("user-2"));
      localStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
      vi.mocked(buscarEu).mockResolvedValue({ ...usuario, id: "user-2", name: "Beltrano" });

      await renderizar();

      expect(screen.getByTestId("user")).toHaveTextContent("Beltrano");
    });

    it("sessao guardada que o servidor recusa abre no login e encerra a sessao", async () => {
      vi.mocked(auth.tokenAtual).mockResolvedValue(TOKEN);
      vi.mocked(buscarEu).mockRejectedValue(new ApiError("Conta pendente", 403));

      await renderizar();

      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
      expect(auth.sair).toHaveBeenCalled();
    });

    it("apaga o que o Nest guardava (gym-monkey.auth)", async () => {
      localStorage.setItem("gym-monkey.auth", JSON.stringify({ token: "velho", user: usuario }));

      await renderizar();

      expect(localStorage.getItem("gym-monkey.auth")).toBeNull();
      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
    });

    it("Supabase nao configurado nao quebra a tela: abre no login", async () => {
      vi.mocked(auth.tokenAtual).mockRejectedValue(new Error("Faltam VITE_SUPABASE_URL"));

      await renderizar();

      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
    });

    it("registra a fonte do token para a camada de api", async () => {
      vi.mocked(auth.tokenAtual).mockResolvedValue(TOKEN);
      await renderizar();

      expect(await tokenDeAgora()).toBe(TOKEN);
    });
  });

  describe("login", () => {
    it("entra, busca quem e a pessoa e guarda nome e papel", async () => {
      vi.mocked(auth.entrarComSenha).mockResolvedValue(TOKEN);
      vi.mocked(buscarEu).mockResolvedValue(usuario);
      await renderizar();

      await userEvent.click(screen.getByText("entrar"));

      await waitFor(() => expect(screen.getByTestId("token")).toHaveTextContent(TOKEN));
      expect(auth.entrarComSenha).toHaveBeenCalledWith("fulano@example.com", "senha1234");
      expect(screen.getByTestId("user")).toHaveTextContent("Fulano");
      expect(JSON.parse(localStorage.getItem(CHAVE_USUARIO)!)).toEqual(usuario);
    });

    it("repassa o erro do Auth e nao cria sessao", async () => {
      vi.mocked(auth.entrarComSenha).mockRejectedValue(new ApiError("E-mail ou senha invalidos", 401));
      await renderizar();

      await userEvent.click(screen.getByText("entrar"));

      await waitFor(() =>
        expect(screen.getByTestId("erro")).toHaveTextContent("E-mail ou senha invalidos"),
      );
      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
      expect(localStorage.getItem(CHAVE_USUARIO)).toBeNull();
    });

    it("conta pendente: mostra o aviso e nao deixa sessao pela metade", async () => {
      // A senha esta certa, entao o Auth abre sessao; quem barra e a API.
      vi.mocked(auth.entrarComSenha).mockResolvedValue(TOKEN);
      vi.mocked(buscarEu).mockRejectedValue(
        new ApiError("Sua conta ainda nao foi liberada. Aguarde a aprovacao de um supervisor.", 403),
      );
      await renderizar();

      await userEvent.click(screen.getByText("entrar"));

      await waitFor(() =>
        expect(screen.getByTestId("erro")).toHaveTextContent("Sua conta ainda nao foi liberada"),
      );
      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
      expect(auth.sair).toHaveBeenCalled();
    });
  });

  describe("cadastro", () => {
    it("cria a conta, NAO loga e devolve o aviso de aprovacao", async () => {
      await renderizar();

      await userEvent.click(screen.getByText("cadastrar"));

      await waitFor(() =>
        expect(screen.getByTestId("aviso")).toHaveTextContent("Aguarde aprovacao"),
      );
      expect(auth.criarConta).toHaveBeenCalledWith("Fulano", "fulano@example.com", "senha1234");
      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
    });

    it("repassa o erro do cadastro (e-mail em uso, senha fraca)", async () => {
      vi.mocked(auth.criarConta).mockRejectedValue(
        new ApiError("Ja existe um usuario com este e-mail", 409),
      );
      await renderizar();

      await userEvent.click(screen.getByText("cadastrar"));

      await waitFor(() =>
        expect(screen.getByTestId("erro")).toHaveTextContent("Ja existe um usuario"),
      );
    });

    it("a sessao que o cadastro abre e descarta NAO vira sessao expirada", async () => {
      vi.mocked(auth.criarConta).mockImplementation(async () => {
        eventoDoAuth("SIGNED_OUT", null);
      });
      await renderizar();

      await userEvent.click(screen.getByText("cadastrar"));

      await waitFor(() => expect(screen.getByTestId("aviso")).not.toHaveTextContent("sem-aviso"));
      expect(screen.getByTestId("expirada")).toHaveTextContent("nao");
    });
  });

  describe("logout", () => {
    it("limpa o estado, apaga o usuario guardado e encerra a sessao no Auth", async () => {
      vi.mocked(auth.tokenAtual).mockResolvedValue(TOKEN);
      localStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
      await renderizar();
      expect(screen.getByTestId("token")).toHaveTextContent(TOKEN);

      await userEvent.click(screen.getByText("sair"));

      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
      expect(localStorage.getItem(CHAVE_USUARIO)).toBeNull();
      expect(auth.sair).toHaveBeenCalled();
    });
  });

  describe("useAuth fora do provider", () => {
    it("lanca erro explicativo", () => {
      // Silencia o error boundary do React no console durante este teste
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});

      expect(() => render(<Sonda />)).toThrow(
        "useAuth deve ser usado dentro de um AuthProvider",
      );

      spy.mockRestore();
    });
  });

  describe("sessao expirada", () => {
    async function logado() {
      vi.mocked(auth.tokenAtual).mockResolvedValue(TOKEN);
      localStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
      await renderizar();
      expect(screen.getByTestId("user")).toHaveTextContent("Fulano");
    }

    it("401 do servidor derruba a sessao e diz por que", async () => {
      await logado();

      // O que a camada de api dispara ao receber 401 numa rota com cracha.
      act(() => avisarSessaoExpirada());

      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
      expect(screen.getByTestId("expirada")).toHaveTextContent("sim");
      expect(localStorage.getItem(CHAVE_USUARIO)).toBeNull();
      expect(auth.sair).toHaveBeenCalled();
    });

    it("o Auth encerrando a sessao sozinho (refresh recusado) tambem derruba", async () => {
      await logado();

      act(() => eventoDoAuth("SIGNED_OUT", null));

      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
      expect(screen.getByTestId("expirada")).toHaveTextContent("sim");
    });

    it("token renovado pelo Auth substitui o antigo, sem sair", async () => {
      await logado();
      const renovado = tokenDe("user-1", "b");

      act(() => eventoDoAuth("TOKEN_REFRESHED", renovado));

      expect(screen.getByTestId("token")).toHaveTextContent(renovado);
      expect(screen.getByTestId("expirada")).toHaveTextContent("nao");
    });

    it("sair por vontade propria NAO conta como sessao expirada", async () => {
      // Dizer "sua sessao expirou" para quem acabou de tocar em Sair inverte a
      // causa: sugere que o app derrubou a pessoa, quando foi ela que saiu.
      await logado();
      vi.mocked(auth.sair).mockImplementation(async () => {
        eventoDoAuth("SIGNED_OUT", null);
      });

      await userEvent.click(screen.getByText("sair"));

      expect(screen.getByTestId("token")).toHaveTextContent("sem-token");
      expect(screen.getByTestId("expirada")).toHaveTextContent("nao");
    });

    it("401 sem ninguem logado nao inventa sessao expirada", async () => {
      await renderizar();

      act(() => avisarSessaoExpirada());

      expect(screen.getByTestId("expirada")).toHaveTextContent("nao");
    });

    it("entrar de novo apaga o aviso de expirada", async () => {
      await logado();
      act(() => avisarSessaoExpirada());
      expect(screen.getByTestId("expirada")).toHaveTextContent("sim");

      vi.mocked(auth.entrarComSenha).mockResolvedValue(TOKEN);
      vi.mocked(buscarEu).mockResolvedValue(usuario);
      await userEvent.click(screen.getByText("entrar"));

      await waitFor(() =>
        expect(screen.getByTestId("expirada")).toHaveTextContent("nao"),
      );
    });
  });
});
