"use server";

import { revalidatePath } from "next/cache";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClienteAdmin, servicoDisponivel } from "@/lib/supabase/admin";
import { hojeSP } from "@/features/divulgacao/tipos";
import { limparDatas, validarRecorrencia, type DadosRecorrencia } from "./recorrencia";
import { AVISO_0102, gerarRecorrentes, modeloDe, SEM_0102 } from "./recorrencia-servidor";

export interface RecorrenciaDoCardView {
  disponivel: boolean;
  podeEditar: boolean;
  ativa: boolean;
  /** Datas que ainda vão virar card. */
  pendentes: string[];
  geradas: string[];
  antecedencia: number;
}

/** O card visto pela RLS, e se a pessoa pode mexer na recorrência (liderança ou responsável). */
async function acessar(tarefaId: string) {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: tarefa } = await supabase.from("tarefas").select("*").eq("id", tarefaId).maybeSingle();
  if (!tarefa) return null;
  const { data: eu } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const papel = (eu as { role: string } | null)?.role;
  const t = tarefa as Record<string, unknown>;
  return { user, tarefa: t, podeEditar: papel === "gerente" || papel === "lider" || t.responsavel_id === user.id };
}

export async function obterRecorrencia(tarefaId: string): Promise<RecorrenciaDoCardView> {
  const vazio: RecorrenciaDoCardView = { disponivel: true, podeEditar: false, ativa: false, pendentes: [], geradas: [], antecedencia: 0 };
  const a = await acessar(tarefaId);
  if (!a || !servicoDisponivel()) return vazio;
  const admin = criarClienteAdmin();
  const teste = await admin.from("tarefa_recorrencias").select("id").limit(1);
  if (teste.error) return { ...vazio, disponivel: false };
  const id = a.tarefa.recorrencia_id as string | null | undefined;
  if (!id) return { ...vazio, podeEditar: a.podeEditar };
  const { data } = await admin.from("tarefa_recorrencias").select("datas, geradas, antecedencia, ativa").eq("id", id).maybeSingle();
  const r = data as { datas: string[]; geradas: string[]; antecedencia: number; ativa: boolean } | null;
  if (!r) return { ...vazio, podeEditar: a.podeEditar };
  const feitas = new Set(r.geradas);
  return {
    disponivel: true,
    podeEditar: a.podeEditar,
    ativa: r.ativa,
    pendentes: r.datas.filter((d) => !feitas.has(d)).sort(),
    geradas: [...r.geradas].sort(),
    antecedencia: r.antecedencia,
  };
}

/** Liga ou atualiza a recorrência de um card. `datas` são as que ainda vão virar card. */
export async function salvarRecorrencia(tarefaId: string, dados: DadosRecorrencia): Promise<{ ok?: boolean; erro?: string; criados?: number }> {
  const a = await acessar(tarefaId);
  if (!a) return { erro: "Tarefa não encontrada ou sem permissão." };
  if (!a.podeEditar) return { erro: "Só a liderança ou o responsável define a recorrência." };
  if (!servicoDisponivel()) return { erro: "Recorrência indisponível no momento." };
  const erro = validarRecorrencia(dados, hojeSP());
  if (erro) return { erro };
  if (!a.tarefa.solicitante || !a.tarefa.prioridade || !a.tarefa.responsavel_id) {
    return { erro: "Preencha e salve responsável, solicitante e prioridade antes de tornar a tarefa recorrente." };
  }

  const admin = criarClienteAdmin();
  let id = (a.tarefa.recorrencia_id as string | null | undefined) ?? null;
  let geradas: string[] = [];
  let existe = false;
  if (id) {
    const { data, error } = await admin.from("tarefa_recorrencias").select("geradas").eq("id", id).maybeSingle();
    if (error) return { erro: SEM_0102.includes(error.code) ? AVISO_0102 : "Não foi possível ler a recorrência." };
    existe = !!data;
    geradas = (data as { geradas: string[] } | null)?.geradas ?? [];
  }
  const campos = { datas: limparDatas([...geradas, ...dados.datas]), antecedencia: dados.antecedencia, ativa: true, updated_at: new Date().toISOString() };

  if (id && existe) {
    // Salvando a partir do card de origem, a cópia guardada é renovada.
    const modelo = a.tarefa.recorrencia_data ? {} : { modelo: modeloDe(a.tarefa) };
    const { error } = await admin.from("tarefa_recorrencias").update({ ...campos, ...modelo }).eq("id", id);
    if (error) return { erro: "Não foi possível salvar a recorrência." };
  } else {
    const { data: nova, error } = await admin.from("tarefa_recorrencias").insert({ ...campos, modelo: modeloDe(a.tarefa), criada_por: a.user.id }).select("id").single();
    if (error || !nova) return { erro: error && SEM_0102.includes(error.code) ? AVISO_0102 : "Não foi possível salvar a recorrência." };
    id = (nova as { id: string }).id;
    const { error: erroLigar } = await admin.from("tarefas").update({ recorrencia_id: id, recorrencia_data: null }).eq("id", tarefaId);
    if (erroLigar) {
      await admin.from("tarefa_recorrencias").delete().eq("id", id);
      return { erro: "Não foi possível ligar a recorrência ao card." };
    }
  }
  const criados = await gerarRecorrentes(id);
  revalidatePath("/operacional");
  return { ok: true, criados };
}

/** Desliga: nenhum card novo é criado (os já criados continuam). */
export async function pararRecorrencia(tarefaId: string): Promise<{ ok?: boolean; erro?: string }> {
  const a = await acessar(tarefaId);
  if (!a?.podeEditar) return { erro: "Só a liderança ou o responsável define a recorrência." };
  const id = a.tarefa.recorrencia_id as string | null | undefined;
  if (!id) return { ok: true };
  const { error } = await criarClienteAdmin().from("tarefa_recorrencias").update({ ativa: false, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { erro: "Não foi possível parar a recorrência." };
  revalidatePath("/operacional");
  return { ok: true };
}
