import "server-only";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { criarClienteAdmin, servicoDisponivel } from "@/lib/supabase/admin";
import { hojeSP } from "@/features/divulgacao/tipos";
import { PREFIXO, TIPO_TREINAMENTO, URL_TREINAMENTOS, lerTreinamentos, planejar, type ItemExistente } from "./treinamentos-planilha";

/** Lê a planilha de treinamentos e atualiza o calendário. */
export async function sincronizarTreinamentos(): Promise<{ naPlanilha: number; inseridos: number; atualizados: number }> {
  const r = await fetch(URL_TREINAMENTOS, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`Não foi possível ler a planilha de treinamentos (${r.status}).`);
  const linhas = lerTreinamentos(Buffer.from(await r.arrayBuffer()));
  // Planilha vazia ou fora do formato: não mexe em nada.
  if (linhas.length === 0) throw new Error("A planilha de treinamentos não tem linhas no formato esperado.");

  const admin = criarClienteAdmin();
  const { data, error } = await admin
    .from("calendario_conteudo")
    .select("id, notion_id, nome, data, status, tipo")
    .or(`notion_id.like.${PREFIXO}%,tipo.eq."${TIPO_TREINAMENTO}"`)
    .limit(2000);
  if (error) throw new Error("Não foi possível ler o calendário.");
  const plano = planejar(linhas, (data as ItemExistente[] | null) ?? [], hojeSP());

  let inseridos = 0;
  for (const n of plano.novos) {
    // `notion_id` é único: se outra leitura inseriu primeiro, esta apenas falha sem duplicar.
    const { error: e } = await admin.from("calendario_conteudo").insert({
      ...n,
      tipo: TIPO_TREINAMENTO,
      canais: ["Google Meet"],
      publico: ["B2B"],
      objetivo: "Informativo",
      responsaveis: [],
    });
    if (!e) inseridos++;
  }
  let atualizados = 0;
  for (const m of plano.mudancas) {
    const { error: e } = await admin.from("calendario_conteudo").update(m.campos).eq("id", m.id);
    if (!e) atualizados++;
  }
  return { naPlanilha: linhas.length, inseridos, atualizados };
}

const INTERVALO_MS = 30 * 60_000;
let ultimaLeitura = 0;

/** Ao abrir o calendário, lê a planilha em segundo plano (no máximo a cada 30 min por servidor). */
export function atualizarTreinamentosEmSegundoPlano(): void {
  if (!servicoDisponivel() || Date.now() - ultimaLeitura < INTERVALO_MS) return;
  ultimaLeitura = Date.now();
  after(async () => {
    try {
      const r = await sincronizarTreinamentos();
      if (r.inseridos || r.atualizados) revalidatePath("/operacional/calendario");
    } catch (e) {
      console.error("treinamentos:", e instanceof Error ? e.message : e);
    }
  });
}
