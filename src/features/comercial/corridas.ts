import type { GrupoCondicao } from "./condicoes-leitura";

/** Corridas de vendas com o período de vendas interpretado (funções puras). */
export interface Corrida {
  hotel: string;
  condicao: string;
  premio: string;
  vencedor: string;
  vendas: string;
  hospedagem: string;
  /** aaaa-mm-dd; sem data inicial quando a planilha diz só "até …". */
  inicio: string | null;
  fim: string;
}

export const ABA_CORRIDAS = "Corrida de vendas";
export const LINK_CORRIDAS = `/comercial?aba=${encodeURIComponent(ABA_CORRIDAS)}`;

function montar(ano: number, mes: number, dia: number): string | null {
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia ? d.toISOString().slice(0, 10) : null;
}

const anoCheio = (a: string) => (a.length === 2 ? 2000 + Number(a) : Number(a));

/**
 * Lê textos como "20/7 a 30/11", "13 a 30/10", "05/10 até 30/12" ou "até 31/03/2027".
 * A planilha quase nunca traz o ano: vale o que deixa o fim mais perto de hoje.
 */
export function lerPeriodo(texto: string, hoje: string): { inicio: string | null; fim: string } | null {
  const t = texto.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim();
  const faixa = t.match(/(\d{1,2})(?:\/(\d{1,2})(?:\/(\d{4}|\d{2}))?)? ?(?:a|ate|-|–) ?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?/);
  const soFim = faixa ? null : t.match(/ate (\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?/);
  const [diaF, mesF, anoF] = faixa ? [faixa[4], faixa[5], faixa[6]] : soFim ? [soFim[1], soFim[2], soFim[3]] : [];
  if (!diaF || !mesF) return null;

  const atual = Number(hoje.slice(0, 4));
  const candidatos = (anoF ? [anoCheio(anoF)] : [atual - 1, atual, atual + 1]).map((a) => montar(a, Number(mesF), Number(diaF))).filter((x): x is string => !!x);
  const distancia = (d: string) => Math.abs(Date.parse(d) - Date.parse(hoje));
  const fim = candidatos.sort((a, b) => distancia(a) - distancia(b))[0];
  if (!fim) return null;
  if (!faixa) return { inicio: null, fim };

  const mesI = Number(faixa[2] ?? mesF);
  let inicio = montar(faixa[3] ? anoCheio(faixa[3]) : Number(fim.slice(0, 4)), mesI, Number(faixa[1]));
  // "15/12 a 20/01": o começo é no ano anterior ao do fim.
  if (inicio && inicio > fim && !faixa[3]) inicio = montar(Number(fim.slice(0, 4)) - 1, mesI, Number(faixa[1]));
  return inicio && inicio <= fim ? { inicio, fim } : null;
}

export type SituacaoCorrida = "ativa" | "programada" | "encerrada" | "sem_periodo";

/** Ativa, programada ou encerrada, pelo período de vendas; vencedor preenchido sem período = encerrada. */
export function situacaoCorrida(campos: { rotulo: string; valor: string }[], hoje: string): SituacaoCorrida {
  const campo = (r: string) => campos.filter((c) => c.rotulo.startsWith(r)).map((c) => c.valor.replace(/\n/g, " ")).join(" ");
  const p = lerPeriodo(campo("Período de vendas"), hoje);
  if (!p) return campo("Vencedor") ? "encerrada" : "sem_periodo";
  if (p.fim < hoje) return "encerrada";
  return p.inicio && p.inicio > hoje ? "programada" : "ativa";
}

/** Corridas em andamento ou futuras; as de período ilegível voltam à parte. */
export function corridasVigentes(grupos: GrupoCondicao[], hoje: string): { corridas: Corrida[]; semPeriodo: string[] } {
  const corridas: Corrida[] = [];
  const semPeriodo: string[] = [];
  for (const i of grupos.flatMap((g) => g.itens)) {
    const campo = (inicio: string) => i.campos.filter((c) => c.rotulo.startsWith(inicio)).map((c) => c.valor.replace(/\n/g, " ")).join(" ");
    const vendas = campo("Período de vendas");
    const periodo = lerPeriodo(vendas, hoje);
    if (!periodo) {
      if (!campo("Vencedor")) semPeriodo.push(i.nome);
      continue;
    }
    if (periodo.fim < hoje) continue;
    corridas.push({ hotel: i.nome, condicao: campo("Condição"), premio: campo("Prêmio"), vencedor: campo("Vencedor"), vendas, hospedagem: campo("Período de hospedagem"), ...periodo });
  }
  // Primeiro as em andamento (a que acaba antes na frente), depois as futuras.
  const ordem = (c: Corrida) => (c.inicio && c.inicio > hoje ? `1${c.inicio}` : `0${c.fim}`);
  return { corridas: corridas.sort((a, b) => ordem(a).localeCompare(ordem(b))), semPeriodo };
}

/** Corridas cujo período de vendas terminou antes de hoje, a partir de uma data. */
export function corridasEncerradas(grupos: GrupoCondicao[], hoje: string, desde: string): Corrida[] {
  return grupos.flatMap((g) => g.itens).flatMap((i) => {
    const campo = (r: string) => i.campos.filter((c) => c.rotulo.startsWith(r)).map((c) => c.valor.replace(/\n/g, " ")).join(" ");
    const vendas = campo("Período de vendas");
    const p = lerPeriodo(vendas, hoje);
    if (!p || p.fim >= hoje || p.fim < desde) return [];
    return [{ hotel: i.nome, condicao: campo("Condição"), premio: campo("Prêmio"), vencedor: campo("Vencedor"), vendas, hospedagem: campo("Período de hospedagem"), ...p }];
  });
}
