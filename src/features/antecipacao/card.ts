import "server-only";
import type { criarClienteAdmin } from "@/lib/supabase/admin";
import { registrarEventosTarefa } from "@/features/operacional/historico";
import { prazoParaGravar } from "@/lib/utils";

/** Quem pede e quem executa os cards automáticos (nomes como no perfil do painel). */
const SOLICITANTE = "Thiago Leal";
const RESPONSAVEL = "Gustavo";
const COLABORADOR = "Shayene";
const PRIORIDADE = 3;

type Admin = ReturnType<typeof criarClienteAdmin>;

export interface PessoasDoCard {
  solicitante?: string;
  responsavel: string;
  colaborador?: string;
  /** Todos os três, para os avisos. */
  todas: string[];
}

export async function pessoasDosCards(admin: Admin): Promise<PessoasDoCard | null> {
  const { data } = await admin.from("profiles").select("id, nome").eq("ativo", true);
  const achar = (nome: string) => ((data as { id: string; nome: string }[] | null) ?? []).find((p) => p.nome.startsWith(nome))?.id;
  const responsavel = achar(RESPONSAVEL);
  if (!responsavel) {
    console.error("[card automático] responsável não encontrado nos perfis ativos");
    return null;
  }
  const solicitante = achar(SOLICITANTE);
  const colaborador = achar(COLABORADOR);
  return { solicitante, responsavel, colaborador, todas: Array.from(new Set([solicitante, responsavel, colaborador].filter((x): x is string => !!x))) };
}

/** Cria o card em "a fazer"; devolve o id, ou null se o banco recusar. */
export async function criarCardAutomatico(
  admin: Admin,
  pessoas: PessoasDoCard,
  dados: { titulo: string; descricao: string; prazo: string; tag: string; origem: string }
): Promise<string | null> {
  const base = { titulo: dados.titulo.slice(0, 200), descricao: dados.descricao, status: "a_fazer", ordem: 0, prazo: prazoParaGravar(dados.prazo), responsavel_id: pessoas.responsavel, solicitante: SOLICITANTE, prioridade: PRIORIDADE, tag: dados.tag };
  const colaborador = pessoas.colaborador ?? null;
  let r = await admin.from("tarefas").insert({ ...base, colaborador_id: colaborador, colaboradores: colaborador ? [colaborador] : [] }).select("id").single();
  // Sem a migration 0099 não existe a lista de colaboradores.
  if (r.error) r = await admin.from("tarefas").insert({ ...base, colaborador_id: colaborador }).select("id").single();
  if (r.error) {
    console.error("[card automático]", r.error.message);
    return null;
  }
  const id = (r.data as { id: string }).id;
  await registrarEventosTarefa(id, pessoas.solicitante ?? null, [{ campo: "criada", para: base.titulo, detalhe: dados.origem }]);
  return id;
}
