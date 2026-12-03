// Contas da meta de leads ativos. Só funções puras.
const DIA = 86_400_000;
/** Dias de um mês médio. */
const MES = 30.4375;

const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
export const diasEntre = (de: string, ate: string) => Math.round((utc(ate) - utc(de)) / DIA);
const somarDias = (iso: string, n: number) => new Date(utc(iso) + n * DIA).toISOString().slice(0, 10);
export const fimDoMes = (aaaaMm: string) => {
  const [a, m] = aaaaMm.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
};

export interface Posicao {
  referencia: string;
  ativos: number;
}

export interface Ritmo {
  porMes: number;
  /** "real": diferença entre duas posições da base; "estimativa": novos menos descadastros e spam. */
  origem: "real" | "estimativa";
  desde?: string;
}

/**
 * Crescimento mensal dos ativos. Com duas posições a pelo menos 25 dias uma da outra, usa o crescimento de verdade
 * (olhando até uns quatro meses para trás); antes disso, a estimativa.
 */
export function ritmoAtual(posicoes: Posicao[], estimativa: number): Ritmo {
  const ordem = [...posicoes].sort((a, b) => a.referencia.localeCompare(b.referencia));
  const ultima = ordem[ordem.length - 1];
  const anteriores = ordem.filter((p) => ultima && diasEntre(p.referencia, ultima.referencia) >= 25);
  if (!ultima || anteriores.length === 0) return { porMes: estimativa, origem: "estimativa" };
  const base = anteriores.find((p) => diasEntre(p.referencia, ultima.referencia) <= 125) ?? anteriores[anteriores.length - 1];
  const porMes = Math.round(((ultima.ativos - base.ativos) / diasEntre(base.referencia, ultima.referencia)) * MES);
  return { porMes, origem: "real", desde: base.referencia };
}

/** Quando o alvo é alcançado partindo de uma posição: a data, "atingido" ou nulo (sem crescimento não há previsão). */
export function quandoAtinge(de: Posicao, alvo: number, porMes: number): string | "atingido" | null {
  if (de.ativos >= alvo) return "atingido";
  if (porMes <= 0) return null;
  const dias = Math.ceil(((alvo - de.ativos) / porMes) * MES);
  return dias > 3650 ? null : somarDias(de.referencia, dias);
}

/** Ativos previstos em uma data pela projeção de referência. */
export const previstoEm = (base: Posicao, porMes: number, data: string) => Math.round(base.ativos + (porMes * diasEntre(base.referencia, data)) / MES);

export interface MesDaMeta {
  mes: string; // aaaa-mm
  previsto: number;
  realizado: Posicao | null;
  /** Realizado menos o previsto para a mesma data. */
  diferenca: number | null;
}

/** Linha do tempo da meta: do mês de partida até o mês previsto de chegada (ou a última posição registrada). */
export function mesesDaMeta(base: Posicao, porMes: number, alvo: number, posicoes: Posicao[]): MesDaMeta[] {
  const chegada = quandoAtinge(base, alvo, porMes);
  const ultima = posicoes.reduce((m, p) => (p.referencia > m ? p.referencia : m), base.referencia);
  const fim = (chegada && chegada !== "atingido" && chegada > ultima ? chegada : ultima).slice(0, 7);
  const saida: MesDaMeta[] = [];
  let [a, m] = base.referencia.slice(0, 7).split("-").map(Number);
  for (let i = 0; i < 24; i++) {
    const mes = `${a}-${String(m).padStart(2, "0")}`;
    const realizado = posicoes.filter((p) => p.referencia.startsWith(mes)).sort((x, y) => x.referencia.localeCompare(y.referencia)).pop() ?? null;
    saida.push({
      mes,
      previsto: previstoEm(base, porMes, fimDoMes(mes)),
      realizado,
      diferenca: realizado ? realizado.ativos - previstoEm(base, porMes, realizado.referencia) : null,
    });
    if (mes >= fim) break;
    m++;
    if (m > 12) {
      m = 1;
      a++;
    }
  }
  return saida;
}

/** O funil do RD só é usado como "novos leads" se bater (até 10%) com os meses que a liderança informou. */
export function funilConfere(informados: Map<string, number>, funil: Map<string, number>): "confere" | "diverge" | "sem comparação" {
  const comuns = Array.from(informados.keys()).filter((m) => funil.has(m));
  if (comuns.length === 0) return "sem comparação";
  return comuns.every((m) => Math.abs(funil.get(m)! - informados.get(m)!) <= informados.get(m)! * 0.1) ? "confere" : "diverge";
}
