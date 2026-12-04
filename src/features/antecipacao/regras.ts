/** Regras da antecipação: o que avisar uma semana antes e quais cards cada tipo gera (funções puras). */
export const DIAS_ANTES = 7;

export type TipoImportante = "evento" | "feira" | "famtour" | "treinamento" | "visita" | "gravacao" | "corrida" | "feriado";

export const ROTULO_IMPORTANTE: Record<TipoImportante, string> = {
  evento: "Evento",
  feira: "Feira",
  famtour: "Famtour",
  treinamento: "Treinamento",
  visita: "Visita",
  gravacao: "Gravação",
  corrida: "Corrida de vendas",
  feriado: "Feriado",
};

export interface Importante {
  /** Identifica a origem (sem a data, para o card não se repetir se a data mudar). */
  id: string;
  tipo: TipoImportante;
  nome: string;
  inicio: string;
  fim: string;
  link: string;
}

/** Entregas que viram card, uma por card. Tipos fora da lista só geram o aviso. */
export const ENTREGAS: Partial<Record<TipoImportante, string[]>> = {
  evento: ["Matéria", "E-mail", "Vídeo"],
  feira: ["Matéria", "E-mail", "Vídeo"],
  famtour: ["Matéria", "E-mail", "Vídeo"],
  treinamento: ["Lâmina de agradecimento", "Lâmina do campeão do sorteio (se houver)", "E-mail"],
};

export const somarDias = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
export const diasAte = (hoje: string, d: string) => Math.round((Date.parse(d) - Date.parse(hoje)) / 86_400_000);

export const quandoComeca = (hoje: string, d: string) => {
  const n = diasAte(hoje, d);
  return n <= 0 ? "Começa hoje" : n === 1 ? "Começa amanhã" : `Em ${n} dias`;
};

const norma = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();

const TIPO_PROJETO: Record<string, TipoImportante> = { eventos: "evento", feiras: "feira", famtour: "famtour" };
const TIPO_CALENDARIO: Record<string, TipoImportante> = { "Treinamento Agentes": "treinamento", Visita: "visita", "Gravação": "gravacao", Eventos: "evento", Feira: "feira", Famtour: "famtour" };

export interface Fontes {
  projetos: { id: string; nome: string; categoria: string; status: string; data_inicio: string | null; data_fim: string | null }[];
  calendario: { id: string; nome: string; tipo: string | null; status: string; data: string | null }[];
  corridas: { hotel: string; inicio: string | null; fim: string }[];
  feriados: { data: string; nome: string }[];
}

/** Tudo que começa de hoje até DIAS_ANTES dias, do mais próximo ao mais distante. */
export function importantes(f: Fontes, hoje: string): Importante[] {
  const limite = somarDias(hoje, DIAS_ANTES);
  const noPrazo = (d: string | null): d is string => !!d && d >= hoje && d <= limite;
  const out: Importante[] = [];

  for (const p of f.projetos) {
    const tipo = TIPO_PROJETO[p.categoria];
    if (!tipo || /conclu|cancel/i.test(p.status) || !noPrazo(p.data_inicio)) continue;
    const fim = p.data_fim && p.data_fim >= p.data_inicio ? p.data_fim : p.data_inicio;
    out.push({ id: `proj:${p.id}`, tipo, nome: p.nome, inicio: p.data_inicio, fim, link: `/projetos/${p.id}` });
  }
  for (const c of f.calendario) {
    const tipo = c.tipo ? TIPO_CALENDARIO[c.tipo] : undefined;
    if (!tipo || /conclu|cancel|postado/i.test(c.status) || !noPrazo(c.data)) continue;
    // O mesmo evento cadastrado como projeto e no calendário conta uma vez.
    if (out.some((x) => x.inicio === c.data && norma(x.nome) === norma(c.nome))) continue;
    out.push({ id: `cal:${c.id}`, tipo, nome: c.nome, inicio: c.data, fim: c.data, link: "/operacional/calendario" });
  }
  for (const c of f.corridas) {
    if (!noPrazo(c.inicio)) continue;
    out.push({ id: `corrida:${norma(c.hotel)}`, tipo: "corrida", nome: c.hotel, inicio: c.inicio, fim: c.fim, link: "/comercial?aba=Corrida%20de%20vendas" });
  }
  const porDia = new Map<string, string[]>();
  for (const x of f.feriados) if (noPrazo(x.data)) porDia.set(x.data, Array.from(new Set([...(porDia.get(x.data) ?? []), x.nome])));
  for (const [data, nomes] of porDia) out.push({ id: `feriado:${data}`, tipo: "feriado", nome: nomes.join(" · "), inicio: data, fim: data, link: "/dashboard" });

  return out.sort((a, b) => a.inicio.localeCompare(b.inicio) || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Card mensal do #TMJLV: só na primeira semana, com prazo no dia 7 (ou no dia útil anterior). */
export function cardTmjlv(hoje: string): { chave: string; titulo: string; prazo: string } | null {
  if (Number(hoje.slice(8)) > 7) return null;
  const mes = hoje.slice(0, 7);
  let prazo = `${mes}-07`;
  while ([0, 6].includes(new Date(`${prazo}T12:00:00Z`).getUTCDay())) prazo = somarDias(prazo, -1);
  if (prazo < hoje) prazo = hoje;
  const nome = new Date(`${mes}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  return { chave: `tmjlv:${mes}`, titulo: `Mandar os ganhadores do #TMJLV (${nome})`, prazo };
}
