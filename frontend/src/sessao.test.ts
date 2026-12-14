import { afterEach, describe, expect, it, vi } from "vitest";
import {
  avisarSessaoExpirada,
  registrarAvisoDeExpiracao,
  registrarFonteDoToken,
  tokenDeAgora,
} from "./sessao";

afterEach(() => {
  registrarAvisoDeExpiracao(null);
  registrarFonteDoToken(null);
});

describe("tokenDeAgora", () => {
  it("pergunta a quem se registrou", async () => {
    registrarFonteDoToken(async () => "token-renovado");

    expect(await tokenDeAgora()).toBe("token-renovado");
  });

  it("sem ninguem registrado, responde null (quem chamou usa o que tem)", async () => {
    expect(await tokenDeAgora()).toBeNull();
  });

  it("fonte que falha NAO derruba a requisicao: responde null", async () => {
    // Ex.: o supabase-js sem rede ao tentar renovar. O servidor decide com o
    // token antigo; se ele estiver vencido, o caminho do 401 ja esta tratado.
    registrarFonteDoToken(async () => {
      throw new Error("sem rede");
    });

    expect(await tokenDeAgora()).toBeNull();
  });

  it("cancelar o registro para de perguntar", async () => {
    const fonte = vi.fn(async () => "x");
    registrarFonteDoToken(fonte);
    registrarFonteDoToken(null);

    expect(await tokenDeAgora()).toBeNull();
    expect(fonte).not.toHaveBeenCalled();
  });
});

describe("aviso de sessao expirada", () => {
  it("chama quem se registrou", () => {
    const avisado = vi.fn();
    registrarAvisoDeExpiracao(avisado);

    avisarSessaoExpirada();

    expect(avisado).toHaveBeenCalledTimes(1);
  });

  it("sem ninguem registrado, nao quebra", () => {
    // Acontece de verdade: um 401 pode chegar entre a montagem e a desmontagem
    // do provider. Explodir aqui derrubaria o app inteiro por causa do aviso.
    expect(() => avisarSessaoExpirada()).not.toThrow();
  });

  it("cancelar o registro para de avisar", () => {
    const avisado = vi.fn();
    registrarAvisoDeExpiracao(avisado);
    registrarAvisoDeExpiracao(null);

    avisarSessaoExpirada();

    expect(avisado).not.toHaveBeenCalled();
  });
});
