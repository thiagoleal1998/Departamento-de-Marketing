import "server-only";
import { unstable_cache } from "next/cache";
import type { DestinoMonitorado } from "./destinos";
import { acharMunicipio, alcance, chaveMunicipio, lerIdap, lerInmet, type AlertaOficial, type Municipio } from "./oficiais-leitura";

const INMET = "https://apiprevmet3.inmet.gov.br/avisos/ativos";
const IDAP = "https://idapfile.mdr.gov.br/idap/api/rss/cap";
const IBGE = "https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado";

// O INMET derruba a conexão de identificadores que não parecem navegador.
const cabecalhos = { "User-Agent": "Mozilla/5.0 (PainelMarketing)" };

async function baixar(url: string, ms: number): Promise<Response> {
  // Sem o cache de fetch do Next (limite de 2 MB): o que fica guardado é a lista já resumida.
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(ms), headers: cabecalhos });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r;
}

interface Consulta {
  alertas: AlertaOficial[];
  quando: string;
}

const inmet = unstable_cache(
  async (): Promise<Consulta> => ({ alertas: lerInmet(await (await baixar(INMET, 15_000)).json()), quando: new Date().toISOString() }),
  ["alertas-inmet-v1"],
  { revalidate: 900 }
);

// O feed da Defesa Civil tem cerca de 30 MB (polígonos), por isso o limite maior.
const defesaCivil = unstable_cache(
  async (): Promise<Consulta> => ({ alertas: lerIdap(await (await baixar(IDAP, 30_000)).text()), quando: new Date().toISOString() }),
  ["alertas-idap-v1"],
  { revalidate: 900 }
);

const municipios = unstable_cache(
  async (): Promise<Municipio[]> => {
    const linhas = (await (await baixar(IBGE, 15_000)).json()) as Record<string, string | number>[];
    return linhas.map((m) => {
      const nome = String(m["municipio-nome"]);
      return [chaveMunicipio(nome), String(m["UF-sigla"]), String(m["municipio-id"]), nome] as Municipio;
    });
  },
  ["municipios-ibge-v1"],
  { revalidate: 30 * 24 * 3600 }
);

export interface FontesOficiais {
  inmet: Consulta | null;
  defesaCivil: Consulta | null;
  municipios: Municipio[] | null;
}

/** Consulta as três fontes ao mesmo tempo; a que falhar volta nula (a tela avisa, em vez de dizer "sem alertas"). */
export async function consultarFontesOficiais(): Promise<FontesOficiais> {
  const tentar = async <T>(nome: string, f: () => Promise<T>): Promise<T | null> => {
    try {
      return await f();
    } catch (e) {
      console.error(`[alertas oficiais] ${nome}:`, e instanceof Error ? e.message : e);
      return null;
    }
  };
  const [i, d, m] = await Promise.all([tentar("INMET", inmet), tentar("Defesa Civil", defesaCivil), tentar("IBGE", municipios)]);
  return { inmet: i, defesaCivil: d, municipios: m };
}

export interface OficiaisDoDestino {
  destino: DestinoMonitorado;
  /** Município conferido, como "Maceió/AL". Nulo quando não foi possível identificar. */
  local: string | null;
  alertas: AlertaOficial[];
}

/** Alertas em vigor (ou já anunciados) para o município de cada destino no Brasil. */
export function oficiaisDosDestinos(destinos: DestinoMonitorado[], fontes: FontesOficiais): OficiaisDoDestino[] {
  const agora = Date.now();
  const todos = [...(fontes.defesaCivil?.alertas ?? []), ...(fontes.inmet?.alertas ?? [])].filter((a) => Date.parse(a.fim) > agora);
  return destinos
    .filter((d) => d.tipo === "nacional")
    .map((destino) => {
      const m = fontes.municipios ? acharMunicipio([destino.municipio, destino.termo], destino.regiao ?? "", fontes.municipios) : null;
      if (!m) return { destino, local: null, alertas: [] };
      // Mensagens repetidas do mesmo órgão sobre o mesmo evento: fica a que vale até mais tarde.
      const unicos = new Map<string, AlertaOficial>();
      for (const a of todos) {
        const como = alcance(a, m);
        if (!como) continue;
        const parcial = como === "estado";
        const chave = `${a.orgao}|${a.evento}|${parcial}`;
        const atual = unicos.get(chave);
        if (!atual || a.nivel > atual.nivel || (a.nivel === atual.nivel && a.fim > atual.fim)) unicos.set(chave, { ...a, areas: undefined, municipios: [], parcial });
      }
      const alertas = Array.from(unicos.values()).sort((a, b) => Number(a.parcial) - Number(b.parcial) || b.nivel - a.nivel || a.inicio.localeCompare(b.inicio));
      return { destino, local: `${m[3]}/${m[1]}`, alertas };
    });
}
