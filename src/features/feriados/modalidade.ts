/** Como a pessoa trabalha no dia em que está escalada num feriado. */
export type Modalidade = "presencial" | "home_office";

export const MODALIDADES: Modalidade[] = ["presencial", "home_office"];

export const ROTULO_MODALIDADE: Record<Modalidade, string> = {
  presencial: "Presencial",
  home_office: "Home office",
};

export const ehModalidade = (v: unknown): v is Modalidade => v === "presencial" || v === "home_office";

/** Quem já estava escalado antes de existir a modalidade (ou veio sem ela) é presencial. */
export const modalidadeOuPadrao = (v: unknown): Modalidade => (ehModalidade(v) ? v : "presencial");

/** Um escalado a gravar: a pessoa e a modalidade dela naquele feriado. */
export interface ItemEscala {
  id: string;
  modalidade: Modalidade;
  /** Jornada "HH:MM" (opcional; os dois ou nenhum). */
  inicio?: string | null;
  fim?: string | null;
}

/** Aceita "HH:MM" ou "HH:MM:SS" (como vem do banco) e devolve "HH:MM"; qualquer outra coisa vira vazio. */
export const horaOuVazio = (v: unknown): string => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d(:\d\d)?$/.test(v) ? v.slice(0, 5) : "");

const curta = (h: string) => Number(h.slice(0, 2)) + "h" + (h.slice(3, 5) === "00" ? "" : h.slice(3, 5));

/** "9h às 19h"; vazio se a jornada não foi informada. */
export function textoJornada(inicio: unknown, fim: unknown): string {
  const i = horaOuVazio(inicio);
  const f = horaOuVazio(fim);
  return i && f ? curta(i) + " às " + curta(f) : "";
}

/** Os dois horários ou nenhum, e a saída depois da entrada. */
export function erroJornada(inicio: unknown, fim: unknown): string | null {
  const i = horaOuVazio(inicio);
  const f = horaOuVazio(fim);
  if (!i && !f) return null;
  if (!i || !f) return "Informe a entrada e a saída da jornada.";
  return f > i ? null : "A saída precisa ser depois da entrada.";
}

/** Horários oferecidos, de meia em meia hora (6h às 23h). */
export const HORARIOS = Array.from({ length: 35 }, (_, k) => {
  const minutos = 6 * 60 + k * 30;
  const valor = String(Math.floor(minutos / 60)).padStart(2, "0") + ":" + String(minutos % 60).padStart(2, "0");
  return { valor, rotulo: curta(valor) };
});
