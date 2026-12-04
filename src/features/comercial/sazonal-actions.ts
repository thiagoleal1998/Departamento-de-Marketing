"use server";

import { revalidatePath } from "next/cache";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClienteAdmin, servicoDisponivel } from "@/lib/supabase/admin";
import { PERIODOS_SAZONAIS } from "./sazonal-tipos";

/** Encerra (ou reativa) um período sazonal inteiro. Gerente e líder. */
export async function definirPeriodoEncerrado(periodo: string, encerrar: boolean): Promise<{ ok?: boolean; erro?: string }> {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erro: "Sessão expirada. Entre novamente." };
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (data?.role !== "gerente" && data?.role !== "lider") return { erro: "Apenas a liderança pode encerrar ou reativar." };
  if (!PERIODOS_SAZONAIS.some((p) => p.id === periodo)) return { erro: "Período não encontrado." };
  if (!servicoDisponivel()) return { erro: "Serviço indisponível no servidor." };

  const { error } = await criarClienteAdmin()
    .from("comercial_sazonal_sync")
    .upsert({ periodo, encerrado_em: encerrar ? new Date().toISOString() : null, encerrado_por: encerrar ? user.id : null });
  if (error) {
    return ["42703", "PGRST204", "42P01", "PGRST205"].includes(error.code)
      ? { erro: "Rode a migration 0104 no Supabase para poder encerrar períodos." }
      : { erro: error.message };
  }
  revalidatePath("/comercial");
  return { ok: true };
}
