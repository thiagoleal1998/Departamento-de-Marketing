import "server-only";
import { unstable_cache } from "next/cache";
import type { DestinoMonitorado } from "./destinos";
import { acharMunicipio, alertasDoMunicipio, chaveMunicipio, lerIdap, lerInmet, type AlertaOficial, type DestinoOficial, type Municipio } from "./oficiais-leitura";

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

// O feed da Defesa Civil tem cerca de 30 MB (polígonos) e o servidor deles não manda em partes nem comprimido:
// no servidor da Vercel passa de 30 s. Por isso é lido por uma rota própria (/api/alertas/defesa-civil), nunca pela tela.
export const consultarDefesaCivil = unstable_cache(
  async (): Promise<Consulta> => {
    const inicio = Date.now();
    const xml = await (await baixar(IDAP, 240_000)).text();
    const alertas = lerIdap(xml);
    console.log(`[alertas oficiais] Defesa Civil: ${Math.round(xml.length / 1e6)} MB em ${Math.round((Date.now() - inicio) / 1000)} s, ${alertas.length} alertas`);
    return { alertas, quando: new Date().toISOString() };
  },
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
  municipios: Municipio[] | null;
}

/** INMET e lista de municípios; o que falhar volta nulo (a tela avisa, em vez de dizer "sem alertas"). */
export async function consultarFontesOficiais(): Promise<FontesOficiais> {
  const tentar = async <T>(nome: string, f: () => Promise<T>): Promise<T | null> => {
    try {
      return await f();
    } catch (e) {
      console.error(`[alertas oficiais] ${nome}:`, e instanceof Error ? e.message : e);
      return null;
    }
  };
  const [i, m] = await Promise.all([tentar("INMET", inmet), tentar("IBGE", municipios)]);
  return { inmet: i, municipios: m };
}

/** Cada destino com o seu município e os avisos do INMET (os da Defesa Civil o navegador junta depois). */
export function oficiaisDosDestinos(destinos: DestinoMonitorado[], fontes: FontesOficiais): DestinoOficial[] {
  return destinos.map((d) => {
    const m = d.tipo === "nacional" && fontes.municipios ? acharMunicipio([d.municipio, d.termo], d.regiao ?? "", fontes.municipios) : null;
    return { termo: d.termo, nome: d.nome, tipo: d.tipo, municipio: m, inmet: m ? alertasDoMunicipio(fontes.inmet?.alertas ?? [], m) : [] };
  });
}
