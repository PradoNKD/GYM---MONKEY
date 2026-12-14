import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { buscarEu } from "./api";
import {
  aoMudarSessao,
  criarConta,
  entrarComSenha,
  MENSAGEM_CADASTRO,
  sair,
  tokenAtual,
} from "./autenticacao";
import { registrarAvisoDeExpiracao, registrarFonteDoToken } from "./sessao";
import type { RegisterResponse, Usuario } from "./types";

/**
 * Nome e papel da pessoa, guardados para abrir o app sem esperar o servidor.
 * O token em si quem guarda e o `supabase-js` (ver autenticacao.ts).
 */
const CHAVE_USUARIO = "gym-monkey.usuario";
/** Onde o Nest guardava token + usuario. Apagado na abertura: nao vale mais. */
const CHAVE_LEGADA = "gym-monkey.auth";

interface AuthContextValue {
  token: string | null;
  user: Usuario | null;
  /** Ja se sabe se ha sessao guardada. Antes disso o app nao mostra tela nenhuma. */
  pronto: boolean;
  login: (email: string, password: string) => Promise<void>;
  cadastrar: (
    name: string,
    email: string,
    password: string,
  ) => Promise<RegisterResponse>;
  logout: () => void;
  /** A sessao caiu sozinha (nao foi a pessoa que tocou em Sair). */
  sessaoExpirada: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function lerUsuario(): Usuario | null {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_USUARIO) ?? "null") as Usuario | null;
    return salvo?.id ? salvo : null;
  } catch {
    return null;
  }
}

/** O `sub` do token, para conferir se o usuario guardado e mesmo o dono dele. */
function idDoToken(token: string): string | null {
  try {
    const meio = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const sub = (JSON.parse(atob(meio)) as { sub?: unknown }).sub;
    return typeof sub === "string" ? sub : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<Usuario | null>(null);
  const [pronto, setPronto] = useState(false);
  const [sessaoExpirada, setSessaoExpirada] = useState(false);

  // Distingue o "saiu" que a pessoa pediu do que o Auth fez sozinho: o
  // SIGNED_OUT chega nos dois casos, e so o segundo e sessao expirada.
  const saindo = useRef(false);
  const logado = useRef(false);

  const entrou = useCallback((novoToken: string, usuario: Usuario) => {
    localStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
    logado.current = true;
    setToken(novoToken);
    setUser(usuario);
  }, []);

  const limpar = useCallback(() => {
    localStorage.removeItem(CHAVE_USUARIO);
    logado.current = false;
    setToken(null);
    setUser(null);
  }, []);

  /** A sessao caiu sem a pessoa pedir: limpa tudo e diz por que. */
  const derrubar = useCallback(() => {
    if (!logado.current) return;
    limpar();
    setSessaoExpirada(true);
    saindo.current = true;
    void sair().finally(() => {
      saindo.current = false;
    });
  }, [limpar]);

  useEffect(() => {
    localStorage.removeItem(CHAVE_LEGADA);

    // A camada de api pede o token aqui a cada chamada (renovado se venceu) e
    // avisa aqui quando o servidor responde 401.
    registrarFonteDoToken(tokenAtual);
    registrarAvisoDeExpiracao(derrubar);

    let vivo = true;
    let cancelar: () => void = () => {};

    (async () => {
      try {
        cancelar = aoMudarSessao((evento, novoToken) => {
          if (evento === "TOKEN_REFRESHED" && novoToken && logado.current) {
            setToken(novoToken);
          }
          // Refresh token recusado, sessao encerrada em outro lugar...
          if (evento === "SIGNED_OUT" && !saindo.current) derrubar();
        });

        const guardado = await tokenAtual();
        if (!guardado) {
          localStorage.removeItem(CHAVE_USUARIO);
          return;
        }

        const salvo = lerUsuario();
        const usuario = salvo && salvo.id === idDoToken(guardado)
          ? salvo
          : await buscarEu(guardado);
        if (vivo) entrou(guardado, usuario);
      } catch {
        // Sessao guardada que o servidor nao aceita (conta pendente, perfil
        // apagado), ou Supabase nao configurado: abre na tela de login.
        localStorage.removeItem(CHAVE_USUARIO);
        await sair().catch(() => {});
      } finally {
        if (vivo) setPronto(true);
      }
    })();

    return () => {
      vivo = false;
      cancelar();
      registrarFonteDoToken(null);
      registrarAvisoDeExpiracao(null);
    };
  }, [derrubar, entrou]);

  const login = useCallback(
    async (email: string, password: string) => {
      const novoToken = await entrarComSenha(email, password);

      let usuario: Usuario;
      try {
        usuario = await buscarEu(novoToken);
      } catch (erro) {
        // Conta ainda nao aprovada (403 com o aviso) ou sem perfil: a senha
        // estava certa, mas nao ha acesso. Nao fica sessao pela metade.
        saindo.current = true;
        await sair();
        saindo.current = false;
        throw erro;
      }

      setSessaoExpirada(false);
      entrou(novoToken, usuario);
    },
    [entrou],
  );

  const cadastrar = useCallback(
    // Cadastro NAO loga: a conta entra pendente de aprovacao. Devolve a
    // mensagem pra tela mostrar e voltar pro modo de login.
    async (name: string, email: string, password: string): Promise<RegisterResponse> => {
      saindo.current = true;
      try {
        await criarConta(name, email, password);
      } finally {
        saindo.current = false;
      }
      return { status: "pending_approval", message: MENSAGEM_CADASTRO };
    },
    [],
  );

  const logout = useCallback(() => {
    limpar();
    // Sair por vontade propria nao e sessao expirada: dizer "sua sessao
    // expirou" para quem acabou de tocar em Sair seria confuso.
    setSessaoExpirada(false);
    saindo.current = true;
    void sair().finally(() => {
      saindo.current = false;
    });
  }, [limpar]);

  const value = useMemo<AuthContextValue>(
    () => ({ token, user, pronto, login, cadastrar, logout, sessaoExpirada }),
    [token, user, pronto, login, cadastrar, logout, sessaoExpirada],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth deve ser usado dentro de um AuthProvider");
  }
  return context;
}
