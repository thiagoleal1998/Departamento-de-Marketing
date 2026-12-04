// Tarefas recorrentes: tipos e contas de datas. Só funções puras (servidor e navegador).

export const MAX_DATAS = 60;

export interface DadosRecorrencia {
  datas: string[]; // aaaa-mm-dd
  antecedencia: number;
}

export const ANTECEDENCIAS: [number, string][] = [
  [0, "No próprio dia do prazo"],
  [1, "1 dia antes"],
  [2, "2 dias antes"],
  [3, "3 dias antes"],
  [7, "1 semana antes"],
  [15, "15 dias antes"],
];

export type Frequencia = "diaria" | "semanal" | "quinzenal" | "mensal";
export const FREQUENCIAS: [Frequencia, string][] = [
  ["diaria", "Todo dia útil"],
  ["semanal", "Toda semana"],
  ["quinzenal", "A cada 15 dias"],
  ["mensal", "Todo mês"],
];

const ehData = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
const somar = (iso: string, dias: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

/** Mesmo dia do mês, N meses depois; em mês mais curto, fica no último dia. */
function somarMeses(iso: string, n: number) {
  const [a, m, d] = iso.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo))).toISOString().slice(0, 10);
}

/** Datas depois de `base` (ela não entra) até `ate`, na frequência escolhida. */
export function gerarDatas(base: string, frequencia: Frequencia, ate: string): string[] {
  if (!ehData(base) || !ehData(ate)) return [];
  const saida: string[] = [];
  for (let i = 1; saida.length < MAX_DATAS && i <= 800; i++) {
    const dia = frequencia === "mensal" ? somarMeses(base, i) : somar(base, i * (frequencia === "semanal" ? 7 : frequencia === "quinzenal" ? 14 : 1));
    if (dia > ate) break;
    const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
    if (frequencia === "diaria" && (semana === 0 || semana === 6)) continue;
    saida.push(dia);
  }
  return saida;
}

/** Datas válidas, sem repetição, em ordem. */
export const limparDatas = (datas: unknown): string[] =>
  Array.from(new Set((Array.isArray(datas) ? datas : []).filter((d): d is string => typeof d === "string" && ehData(d)))).sort();

/** Confere o que veio da tela. `hoje`: não se agenda card para o passado. */
export function validarRecorrencia(r: DadosRecorrencia, hoje: string): string | null {
  const datas = limparDatas(r.datas);
  if (datas.length === 0) return "Escolha pelo menos uma data para a recorrência.";
  if (datas.length > MAX_DATAS) return `Escolha no máximo ${MAX_DATAS} datas.`;
  if (datas[0] < hoje) return "As datas da recorrência não podem estar no passado.";
  if (datas[datas.length - 1] > somar(hoje, 800)) return "Escolha datas de até dois anos à frente.";
  if (!Number.isInteger(r.antecedencia) || r.antecedencia < 0 || r.antecedencia > 60) return "Antecedência inválida.";
  return null;
}

/** Datas que já devem virar card hoje. */
export function datasDevidas(datas: string[], geradas: string[], antecedencia: number, hoje: string): string[] {
  const feitas = new Set(geradas);
  return limparDatas(datas).filter((d) => !feitas.has(d) && somar(d, -antecedencia) <= hoje);
}
