import "server-only";
import { unstable_cache } from "next/cache";
import { lerCondicoes, type Condicoes } from "./condicoes-leitura";

export const ETIQUETA_CONDICOES = "comercial-condicoes";

// O ID fica só em variável de ambiente: o repositório é público e a planilha tem condições comerciais.
const planilhaId = () => process.env.CONDICOES_PLANILHA_ID ?? "";

export const condicoesPlanilhaUrl = () => (planilhaId() ? `https://docs.google.com/spreadsheets/d/${planilhaId()}/edit` : null);

const baixar = unstable_cache(
  async (id: string): Promise<Condicoes & { lidoEm: string }> => {
    const res = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Não foi possível ler a planilha (HTTP ${res.status}). Ela precisa estar compartilhada por link.`);
    return { ...lerCondicoes(Buffer.from(await res.arrayBuffer())), lidoEm: new Date().toISOString() };
  },
  [ETIQUETA_CONDICOES],
  { revalidate: 600, tags: [ETIQUETA_CONDICOES] }
);

/** Condições exclusivas e corridas de vendas; relidas da planilha a cada 10 minutos. */
export async function buscarCondicoes(): Promise<{ dados: (Condicoes & { lidoEm: string }) | null; erro: string | null }> {
  const id = planilhaId();
  if (!id) return { dados: null, erro: "A planilha ainda não está configurada (variável CONDICOES_PLANILHA_ID)." };
  try {
    return { dados: await baixar(id), erro: null };
  } catch (e) {
    console.error("[condições do comercial]", e);
    return { dados: null, erro: "Não consegui ler a planilha agora. Confira o compartilhamento e tente novamente." };
  }
}
