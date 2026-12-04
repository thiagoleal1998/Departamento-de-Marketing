"use server";

import { revalidatePath } from "next/cache";
import { criarClienteServidor } from "@/lib/supabase/server";
import { contagensDeSegmentacoesRD, type SegmentacaoRD } from "@/lib/rd";

type Resultado = { ok?: boolean; erro?: string };

/** "248.869" ou "248869" → 248869; vazio ou texto sem número → nulo. */
const numero = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").trim();
  if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(t)) return null;
  const n = Number(t.replace(/\./g, ""));
  return n <= 100_000_000 ? n : null;
};

const SEM_TABELA = ["42P01", "PGRST205"];
const falha = (codigo: string | undefined) =>
  SEM_TABELA.includes(codigo ?? "") ? "Rode a migration 0100 no Supabase para gravar estes números." : "Não foi possível salvar. Só a liderança pode alterar estes números.";

/** Novos leads de um mês (grava ou corrige). A RLS deixa só a liderança escrever. */
export async function salvarLeadsDoMes(dados: FormData): Promise<Resultado> {
  const mes = String(dados.get("mes") ?? "");
  const novos = numero(dados.get("novos"));
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return { erro: "Escolha o mês." };
  if (novos === null) return { erro: "Informe a quantidade de novos leads (só números)." };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("rd_leads_mensais").upsert({ mes: `${mes}-01`, novos, atualizado_em: new Date().toISOString() });
  if (error) return { erro: falha(error.code) };
  revalidatePath("/relatorios");
  return { ok: true };
}

/** Retrato da base em uma data: total, ativos e franquia do plano. */
export async function salvarPosicaoDaBase(dados: FormData): Promise<Resultado> {
  const referencia = String(dados.get("referencia") ?? "");
  const total = numero(dados.get("total"));
  const ativos = numero(dados.get("ativos"));
  const limite = numero(dados.get("limite"));
  const plano = String(dados.get("plano") ?? "").trim().slice(0, 40);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(referencia)) return { erro: "Informe a data dos números." };
  if (total === null || ativos === null || limite === null || limite === 0) return { erro: "Preencha total, ativos e limite com números." };
  if (ativos > total) return { erro: "Os leads ativos não podem passar do total da base." };
  if (!plano) return { erro: "Informe o nome do plano." };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("rd_base_posicoes").upsert({ referencia, total, ativos, plano, limite_ativos: limite, atualizado_em: new Date().toISOString() });
  if (error) return { erro: falha(error.code) };
  revalidatePath("/relatorios");
  return { ok: true };
}

/** Consulta no RD as segmentações e suas contagens. Só mostra; nada é gravado. */
export async function consultarSegmentacoesRD(): Promise<{ itens?: SegmentacaoRD[]; erro?: string }> {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erro: "Sessão expirada. Entre novamente." };
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const papel = (data as { role: string } | null)?.role;
  if (papel !== "gerente" && papel !== "lider") return { erro: "Só a liderança acessa os dados do RD Station." };
  try {
    return { itens: await contagensDeSegmentacoesRD() };
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Não foi possível consultar o RD Station." };
  }
}
