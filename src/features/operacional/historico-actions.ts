"use server";

import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClienteAdmin, servicoDisponivel } from "@/lib/supabase/admin";
import { enviarPush } from "@/lib/push";
import { MAX_COMENTARIO, type EventoTarefa } from "./historico-tipos";

/** Linha do tempo de uma tarefa (da mais recente para a mais antiga). Só quem enxerga a tarefa lê o histórico. */
export async function historicoDaTarefa(tarefaId: string): Promise<{ eventos: EventoTarefa[]; semTabela?: boolean }> {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { eventos: [] };

  const { data, error } = await supabase
    .from("tarefa_historico")
    .select("id, campo, de, para, motivo, detalhe, autor_id, created_at")
    .eq("tarefa_id", tarefaId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return { eventos: [], semTabela: true };

  const linhas = (data as { id: string; campo: string; de: string | null; para: string | null; motivo: string | null; detalhe: string | null; autor_id: string | null; created_at: string }[] | null) ?? [];
  // Nomes: o colaborador não lê o perfil dos colegas pela regra de acesso, então vêm pelo servidor.
  const nomes = new Map<string, string>();
  const ids = Array.from(new Set(linhas.map((l) => l.autor_id).filter((x): x is string => !!x)));
  if (ids.length > 0 && servicoDisponivel()) {
    const { data: ps } = await criarClienteAdmin().from("profiles").select("id, nome").in("id", ids);
    for (const p of (ps as { id: string; nome: string }[] | null) ?? []) nomes.set(p.id, p.nome);
  }
  return {
    eventos: linhas.map((l) => ({ id: l.id, campo: l.campo, de: l.de, para: l.para, motivo: l.motivo, detalhe: l.detalhe, autor: l.autor_id ? nomes.get(l.autor_id) ?? null : null, quando: l.created_at })),
  };
}

/**
 * Comentário no card: fica na linha do tempo (campo "comentario", texto em `detalhe`). Comenta quem enxerga a tarefa;
 * responsável e colaborador são avisados.
 */
export async function comentarTarefa(tarefaId: string, texto: string): Promise<{ ok?: boolean; erro?: string }> {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erro: "Sessão expirada. Entre novamente." };

  const limpo = texto.trim();
  if (!limpo) return { erro: "Escreva o comentário." };
  if (limpo.length > MAX_COMENTARIO) return { erro: `Comentário muito longo (máx. ${MAX_COMENTARIO}).` };
  if (!servicoDisponivel()) return { erro: "Comentários indisponíveis no momento." };

  // A leitura passa pela RLS: só quem enxerga o card comenta. "*" para funcionar sem a coluna de colaborador (0070).
  const { data: tarefa } = await supabase.from("tarefas").select("*").eq("id", tarefaId).maybeSingle();
  if (!tarefa) return { erro: "Você não tem acesso a este card." };

  const admin = criarClienteAdmin();
  const { error } = await admin.from("tarefa_historico").insert({ tarefa_id: tarefaId, autor_id: user.id, campo: "comentario", detalhe: limpo });
  if (error) {
    return {
      erro:
        error.code === "42P01" || error.code === "PGRST205"
          ? "Os comentários precisam do histórico das tarefas (migration 0087)."
          : "Não foi possível salvar o comentário. Tente novamente.",
    };
  }

  // O aviso é complementar: o comentário já está salvo.
  try {
    const t = tarefa as { titulo: string; responsavel_id: string | null; colaborador_id?: string | null };
    const destinatarios = Array.from(new Set([t.responsavel_id, t.colaborador_id])).filter((id): id is string => !!id && id !== user.id);
    if (destinatarios.length > 0) {
      const titulo = "Novo comentário no card: " + t.titulo;
      const link = "/operacional?tarefa=" + tarefaId;
      await admin.from("notificacoes").insert(destinatarios.map((destinatario_id) => ({ destinatario_id, tipo: "tarefa", titulo, link })));
      await enviarPush(destinatarios, { titulo, corpo: limpo.slice(0, 140), url: link });
    }
  } catch {
    // ignora
  }
  return { ok: true };
}
