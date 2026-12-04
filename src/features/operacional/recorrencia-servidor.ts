import "server-only";
import { criarClienteAdmin, servicoDisponivel } from "@/lib/supabase/admin";
import { hojeSP } from "@/features/divulgacao/tipos";
import { prazoParaGravar } from "@/lib/utils";
import { registrarEventosTarefa } from "./historico";
import { datasDevidas } from "./recorrencia";

export const SEM_0102 = ["42P01", "42703", "PGRST204", "PGRST205"];
export const AVISO_0102 = "As tarefas recorrentes precisam ser ativadas no banco (rode a migration 0102).";

/** Campos que os próximos cards copiam. */
const CAMPOS = ["titulo", "descricao", "responsavel_id", "prioridade", "solicitante", "tag", "link", "link_site", "conteudo", "pasta_raiz", "pasta_caminho", "lembretes", "colaborador_id", "colaboradores"];

export function modeloDe(tarefa: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(CAMPOS.filter((c) => Object.prototype.hasOwnProperty.call(tarefa, c)).map((c) => [c, tarefa[c]]));
}

interface Recorrencia {
  id: string;
  modelo: Record<string, unknown>;
  datas: string[];
  geradas: string[];
  antecedencia: number;
  criada_por: string | null;
}

/**
 * Cria os cards cujas datas chegaram (considerando a antecedência). Roda no agendador diário e ao abrir o quadro.
 * Seguro de repetir: o índice único (série, data) impede duplicar, e a data fica marcada como gerada.
 */
export async function gerarRecorrentes(soSerie?: string): Promise<number> {
  if (!servicoDisponivel()) return 0;
  const admin = criarClienteAdmin();
  let consulta = admin.from("tarefa_recorrencias").select("id, modelo, datas, geradas, antecedencia, criada_por").eq("ativa", true);
  if (soSerie) consulta = consulta.eq("id", soSerie);
  const { data, error } = await consulta.limit(500);
  if (error) return 0; // sem a migration 0102

  const hoje = hojeSP();
  let criados = 0;
  for (const r of (data as Recorrencia[] | null) ?? []) {
    const devidas = datasDevidas(r.datas, r.geradas, r.antecedencia, hoje);
    if (devidas.length === 0) continue;
    // Copia o card de origem como está agora; se ele foi excluído, o que foi guardado.
    const { data: origem } = await admin.from("tarefas").select("*").eq("recorrencia_id", r.id).is("recorrencia_data", null).limit(1).maybeSingle();
    const modelo = origem ? modeloDe(origem as Record<string, unknown>) : r.modelo;
    const feitas = [...r.geradas];
    for (const dia of devidas) {
      const { data: card, error: erro } = await admin
        .from("tarefas")
        .insert({ ...modelo, status: "a_fazer", ordem: 0, prazo: prazoParaGravar(dia), recorrencia_id: r.id, recorrencia_data: dia })
        .select("id")
        .single();
      if (erro) {
        if (erro.code === "23505") feitas.push(dia); // outra execução já criou
        else console.error("[recorrência]", r.id, dia, erro.message);
        continue;
      }
      feitas.push(dia);
      criados++;
      const id = (card as { id: string }).id;
      await registrarEventosTarefa(id, r.criada_por, [{ campo: "criada", para: String(modelo.titulo ?? ""), detalhe: "Gerada pela recorrência" }]);
      const colaboradores = (modelo.colaboradores as string[] | undefined) ?? [modelo.colaborador_id];
      const pessoas = Array.from(new Set([modelo.responsavel_id, ...colaboradores].filter((x): x is string => typeof x === "string")));
      if (pessoas.length > 0) {
        await admin
          .from("notificacoes")
          .insert(pessoas.map((destinatario_id) => ({ destinatario_id, tipo: "tarefa", titulo: `Tarefa recorrente: ${String(modelo.titulo ?? "")}`, link: "/operacional?tarefa=" + id })));
      }
    }
    await admin.from("tarefa_recorrencias").update({ geradas: feitas, updated_at: new Date().toISOString() }).eq("id", r.id);
  }
  return criados;
}
