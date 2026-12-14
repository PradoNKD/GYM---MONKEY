/**
 * Sessao: de onde vem o token de cada requisicao e quem avisa quando ela cai.
 *
 * Antes disto ninguem tratava 401. O token vencia (eram 12h) e o app **nao
 * voltava para o login**: mostrava "Unauthorized" em ingles, em vermelho, com
 * um botao "Tentar de novo" que falharia para sempre.
 *
 * Com o Supabase Auth (passo 6) o token vale 1h e e renovado sozinho, entao
 * sao duas pecas:
 *
 * 1. `tokenDeAgora`: a camada de api pede o token na hora de cada chamada, a
 *    quem se registrou (o AuthContext, que pergunta ao `supabase-js`). Um token
 *    vencido e renovado antes de sair, em vez de virar 401.
 * 2. `avisarSessaoExpirada`, disparado pela camada de api quando o servidor
 *    responde 401 mesmo assim. Esse e o caso de verdade: conta desativada, ou
 *    sessao encerrada em outro lugar.
 *
 * As duas existem por registro, e nao por import, porque a camada de api nao
 * conhece React nem o `supabase-js`.
 */

let aoExpirar: (() => void) | null = null;
let fonteDoToken: (() => Promise<string | null>) | null = null;

/**
 * Registra quem deve ser avisado quando a sessao cair. Passar `null` cancela o
 * registro.
 */
export function registrarAvisoDeExpiracao(callback: (() => void) | null): void {
  aoExpirar = callback;
}

export function avisarSessaoExpirada(): void {
  aoExpirar?.();
}

/** Registra de onde vem o token atual. Passar `null` cancela o registro. */
export function registrarFonteDoToken(fonte: (() => Promise<string | null>) | null): void {
  fonteDoToken = fonte;
}

/**
 * O token para mandar agora, ou `null` se ninguem souber dizer. **Nunca
 * lanca:** se a fonte falhar, quem chamou usa o token que ja tinha, e o
 * servidor decide -- um erro aqui nao pode derrubar a requisicao.
 */
export async function tokenDeAgora(): Promise<string | null> {
  if (!fonteDoToken) return null;
  try {
    return await fonteDoToken();
  } catch {
    return null;
  }
}
