// Leitura dos alertas oficiais (INMET e Defesa Civil/IDAP) e ligação com os municípios. Só funções puras.
import { semAcento } from "./classificar";

export type Nivel = 1 | 2 | 3;

export interface AlertaOficial {
  id: string;
  fonte: "INMET" | "Defesa Civil";
  /** Quem emitiu (ex.: "Defesa Civil Estadual do Rio de Janeiro"). */
  orgao: string;
  evento: string;
  /** Rótulo do nível, como a fonte classifica. */
  severidade: string;
  nivel: Nivel;
  inicio: string; // ISO
  fim: string; // ISO
  link: string | null;
  /** Códigos IBGE dos municípios do alerta. */
  municipios: string[];
  /** Só quando a mensagem vem sem códigos: áreas escritas, como "Mangaratiba/RJ" ou "MINAS GERAIS/MG". */
  areas?: string[];
  /** Marcado na ligação com o destino: o alerta cita o estado, não o município. */
  parcial?: boolean;
}

/** Resumo mais velho que isto não serve para afirmar que não há alerta. */
export const RESUMO_VELHO_MS = 60 * 60 * 1000;

export interface DestinoOficial {
  termo: string;
  nome: string;
  tipo: "nacional" | "internacional";
  /** Município conferido; nulo quando não foi possível identificar (ou é no exterior). */
  municipio: Municipio | null;
  inmet: AlertaOficial[];
}

/** [nome do município sem acento, UF, código IBGE, nome como se escreve] */
export type Municipio = [string, string, string, string];

const isoBrasilia = (t: string) => {
  const d = new Date(`${t.trim().replace(" ", "T")}:00-03:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

interface AvisoInmet {
  id: number;
  descricao?: string;
  severidade?: string;
  inicio?: string;
  fim?: string;
  geocodes?: string;
  encerrado?: boolean;
}

/** Resposta de /avisos/ativos: { hoje: [...], futuro: [...] }. */
export function lerInmet(json: unknown, agora = Date.now()): AlertaOficial[] {
  const j = json as { hoje?: AvisoInmet[]; futuro?: AvisoInmet[] } | null;
  if (!j || (!Array.isArray(j.hoje) && !Array.isArray(j.futuro))) throw new Error("INMET: resposta em formato inesperado");
  const saida = new Map<string, AlertaOficial>();
  for (const a of [...(j.hoje ?? []), ...(j.futuro ?? [])]) {
    const inicio = isoBrasilia(a.inicio ?? "");
    const fim = isoBrasilia(a.fim ?? "");
    if (a.encerrado || !inicio || !fim || Date.parse(fim) <= agora) continue;
    const severidade = a.severidade ?? "Aviso";
    const s = semAcento(severidade);
    saida.set(String(a.id), {
      id: `inmet-${a.id}`,
      fonte: "INMET",
      orgao: "INMET",
      evento: a.descricao ?? "Aviso meteorológico",
      severidade,
      nivel: s.includes("grande") ? 3 : s.includes("potencial") ? 1 : 2,
      inicio,
      fim,
      link: `https://avisos.inmet.gov.br/${a.id}`,
      municipios: String(a.geocodes ?? "").match(/\d{7}/g) ?? [],
    });
  }
  return Array.from(saida.values());
}

const entidades = (t: string) =>
  t
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();

/** Texto de uma tag, sem expressão regular sobre o bloco inteiro (o feed tem dezenas de MB de polígonos). */
function campo(bloco: string, nome: string): string {
  const a = bloco.indexOf(`<${nome}>`);
  if (a < 0) return "";
  const b = bloco.indexOf(`</${nome}>`, a);
  return b < 0 ? "" : entidades(bloco.slice(a + nome.length + 2, b));
}

const NIVEL_CAP: Record<string, [string, Nivel]> = {
  Minor: ["Risco baixo", 1],
  Moderate: ["Risco moderado", 1],
  Severe: ["Risco alto", 2],
  Extreme: ["Risco extremo", 3],
};

const frase = (t: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : "Alerta");

/** Feed Atom com mensagens CAP do IDAP (alertas da Defesa Civil nacional, estaduais e municipais). */
export function lerIdap(xml: string, agora = Date.now()): AlertaOficial[] {
  if (!xml.includes("<feed")) throw new Error("Defesa Civil: resposta em formato inesperado");
  const saida = new Map<string, AlertaOficial>();
  const substituidos: string[] = [];
  for (const bloco of xml.split("<entry>").slice(1)) {
    const tipo = campo(bloco, "msgType");
    // "Update" e "Cancel" apontam a mensagem que deixam de valer: "remetente,identificador,data".
    if (tipo !== "Alert") for (const r of campo(bloco, "references").split(/\s+/)) if (r.split(",")[1]) substituidos.push(r.split(",")[1]);
    if (tipo === "Cancel" || campo(bloco, "status") !== "Actual") continue;
    const id = campo(bloco, "identifier");
    const fim = new Date(campo(bloco, "expires"));
    const inicio = new Date(campo(bloco, "onset") || campo(bloco, "sent"));
    if (!id || Number.isNaN(fim.getTime()) || Number.isNaN(inicio.getTime()) || fim.getTime() <= agora) continue;
    const [severidade, nivel] = NIVEL_CAP[campo(bloco, "severity")] ?? ["Alerta", 1];
    const municipios: string[] = [];
    for (const parte of bloco.split("<valueName>IBGE</valueName>").slice(1)) {
      const codigo = campo(parte.slice(0, 80), "value");
      if (/^\d{7}$/.test(codigo)) municipios.push(codigo);
    }
    const areas = municipios.length > 0 ? undefined : campo(bloco, "areaDesc").split(",").map((a) => a.trim()).filter(Boolean);
    saida.set(id, {
      areas,
      id: `idap-${id}`,
      fonte: "Defesa Civil",
      orgao: campo(bloco, "senderName") || "Defesa Civil",
      evento: frase(campo(bloco, "event")),
      severidade,
      nivel,
      inicio: inicio.toISOString(),
      fim: fim.toISOString(),
      link: null,
      municipios,
    });
  }
  for (const id of substituidos) saida.delete(id);
  return Array.from(saida.values());
}

const UFS: Record<string, string> = {
  acre: "AC", alagoas: "AL", amapa: "AP", amazonas: "AM", bahia: "BA", ceara: "CE", "distrito federal": "DF", "espirito santo": "ES",
  goias: "GO", maranhao: "MA", "mato grosso do sul": "MS", "mato grosso": "MT", "minas gerais": "MG", para: "PA", paraiba: "PB",
  parana: "PR", pernambuco: "PE", piaui: "PI", "rio de janeiro": "RJ", "rio grande do norte": "RN", "rio grande do sul": "RS",
  rondonia: "RO", roraima: "RR", "santa catarina": "SC", "sao paulo": "SP", sergipe: "SE", tocantins: "TO",
};

/** Sigla do estado a partir de "Alagoas", "AL", "Bahia, Brasil"… (nulo se não citar um estado). */
export function siglaDoEstado(regiao: string): string | null {
  for (const parte of regiao.split(/[,/()]| - /)) {
    const p = parte.trim();
    if (!p) continue;
    const nome = UFS[semAcento(p).replace(/^estado d[eoa] /, "")];
    if (nome) return nome;
    if (Object.values(UFS).includes(p.toUpperCase())) return p.toUpperCase();
  }
  return null;
}

const chaveNome = (t: string) => semAcento(t).replace(/[^a-z0-9]+/g, " ").trim();
export const chaveMunicipio = chaveNome;

/**
 * Município de um destino: tenta cada nome candidato dentro do estado informado. Sem estado, só aceita nome que
 * existe uma única vez no país (evita alerta de uma cidade homônima).
 */
export function acharMunicipio(candidatos: (string | undefined)[], regiao: string, lista: Municipio[]): Municipio | null {
  const uf = siglaDoEstado(regiao);
  for (const c of candidatos) {
    const nome = chaveNome((c ?? "").split(/[,(/]/)[0]);
    if (!nome) continue;
    const achados = lista.filter((m) => m[0] === nome && (!uf || m[1] === uf));
    if (achados.length === 1) return achados[0];
  }
  return null;
}

/** O alerta vale para o município? "sim" (código ou nome), "estado" (só cita o estado dele) ou não. */
export function alcance(a: AlertaOficial, m: Municipio): "sim" | "estado" | null {
  if (a.municipios.includes(m[2])) return "sim";
  let doEstado = false;
  for (const area of a.areas ?? []) {
    const [nome, uf] = area.split("/").map((p) => p.trim());
    if (uf !== m[1]) continue;
    // "SÃO PAULO/SP" e "RIO DE JANEIRO/RJ" (em maiúsculas) são o estado, não a capital.
    if (nome === nome.toUpperCase() && siglaDoEstado(nome) === uf) doEstado = true;
    else if (chaveNome(nome) === m[0]) return "sim";
  }
  return doEstado ? "estado" : null;
}

/** Alertas em vigor de um município, sem repetição do mesmo órgão e evento (fica o mais grave ou que vale até mais tarde). */
export function alertasDoMunicipio(todos: AlertaOficial[], m: Municipio, agora = Date.now()): AlertaOficial[] {
  const unicos = new Map<string, AlertaOficial>();
  for (const a of todos) {
    const como = Date.parse(a.fim) > agora ? alcance(a, m) : null;
    if (!como) continue;
    const parcial = como === "estado";
    const chave = `${a.orgao}|${a.evento}|${parcial}`;
    const atual = unicos.get(chave);
    if (!atual || a.nivel > atual.nivel || (a.nivel === atual.nivel && a.fim > atual.fim)) unicos.set(chave, { ...a, areas: undefined, municipios: [], parcial });
  }
  return ordenarAlertas(Array.from(unicos.values()));
}

/** Os que citam o município primeiro; depois os mais graves. */
export function ordenarAlertas(alertas: AlertaOficial[]): AlertaOficial[] {
  return [...alertas].sort((a, b) => Number(!!a.parcial) - Number(!!b.parcial) || b.nivel - a.nivel || a.inicio.localeCompare(b.inicio));
}
