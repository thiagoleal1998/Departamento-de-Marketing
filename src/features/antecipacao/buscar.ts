import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buscarCondicoes } from "@/features/comercial/condicoes";
import { corridasVigentes } from "@/features/comercial/corridas";
import { feriadosDoAno } from "@/features/feriados/calendario";
import { DIAS_ANTES, importantes, somarDias, type Importante } from "./regras";

/** Junta projetos, calendário, corridas e feriados dos próximos dias. */
export async function buscarImportantes(supabase: SupabaseClient, hoje: string): Promise<Importante[]> {
  const limite = somarDias(hoje, DIAS_ANTES);
  const [projetos, calendario, extras, condicoes] = await Promise.all([
    supabase.from("projetos").select("id, nome, categoria, status, data_inicio, data_fim").gte("data_inicio", hoje).lte("data_inicio", limite).limit(200),
    supabase.from("calendario_conteudo").select("id, nome, tipo, status, data").gte("data", hoje).lte("data", limite).limit(500),
    supabase.from("feriados_extras").select("data, nome").gte("data", hoje).lte("data", limite),
    buscarCondicoes(),
  ]);
  const ano = Number(hoje.slice(0, 4));
  return importantes(
    {
      projetos: projetos.data ?? [],
      calendario: calendario.data ?? [],
      corridas: corridasVigentes(condicoes.dados?.corridas ?? [], hoje).corridas,
      feriados: [...feriadosDoAno(ano), ...feriadosDoAno(ano + 1), ...((extras.data as { data: string; nome: string }[] | null) ?? [])],
    },
    hoje
  );
}
