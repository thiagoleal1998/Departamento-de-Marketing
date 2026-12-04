import "server-only";
import { criarClienteAdmin, servicoDisponivel } from "@/lib/supabase/admin";
import { enviarPush } from "@/lib/push";
import { hojeSP } from "@/features/divulgacao/tipos";
import { registrarEventosTarefa } from "@/features/operacional/historico";
import { formatarData, prazoParaGravar } from "@/lib/utils";
import { buscarCondicoes } from "./condicoes";
import { corridasEncerradas, type Corrida } from "./corridas";

/** Corridas que terminaram antes disto são de quando o aviso ainda não existia: não geram card. */
const DESDE = "2026-12-04";
/** Quem pede e quem executa a divulgação do ganhador (nomes como no perfil do painel). */
const SOLICITANTE = "Thiago Leal";
const RESPONSAVEL = "Gustavo";
const COLABORADOR = "Shayene";
const DIAS_PRAZO = 7;
const PRIORIDADE = 3;

const chaveDe = (c: Corrida) => `${c.hotel}|${c.inicio ?? ""}|${c.fim}`.toLowerCase();

/**
 * Para cada corrida encerrada: cria o card "divulgar o ganhador" e avisa o solicitante e a equipe.
 * Roda no agendador diário; a chave da tabela impede repetir. Sem a migration 0105 não faz nada.
 */
export async function avisarCorridasEncerradas(): Promise<number> {
  if (!servicoDisponivel()) return 0;
  const { dados } = await buscarCondicoes();
  const hoje = hojeSP();
  const encerradas = corridasEncerradas(dados?.corridas ?? [], hoje, DESDE);
  if (encerradas.length === 0) return 0;

  const admin = criarClienteAdmin();
  const { data: perfis } = await admin.from("profiles").select("id, nome").eq("ativo", true);
  const achar = (nome: string) => ((perfis as { id: string; nome: string }[] | null) ?? []).find((p) => p.nome.startsWith(nome))?.id;
  const solicitante = achar(SOLICITANTE);
  const responsavel = achar(RESPONSAVEL);
  const colaborador = achar(COLABORADOR);
  if (!responsavel) {
    console.error("[corrida encerrada] responsável não encontrado nos perfis ativos");
    return 0;
  }

  let criados = 0;
  for (const c of encerradas) {
    // Marca antes de criar: duas execuções ao mesmo tempo não geram dois cards.
    const chave = chaveDe(c);
    const marca = await admin.from("comercial_corridas_avisos").insert({ chave, hotel: c.hotel, fim: c.fim });
    if (marca.error) {
      if (marca.error.code !== "23505") console.error("[corrida encerrada]", marca.error.message);
      continue;
    }

    const prazo = new Date(Date.parse(hoje) + DIAS_PRAZO * 86_400_000).toISOString().slice(0, 10);
    const titulo = `Divulgar o ganhador da corrida de vendas: ${c.hotel}`;
    const descricao = [
      `A corrida de vendas encerrou em **${formatarData(prazoParaGravar(c.fim))}**.`,
      c.condicao ? `**Regra:** ${c.condicao}` : "",
      c.premio ? `**Prêmio:** ${c.premio}` : "",
      c.vencedor ? `**Vencedor (planilha):** ${c.vencedor}` : "**Vencedor:** confirmar com o Comercial.",
    ]
      .filter(Boolean)
      .join("\n\n");
    const base = { titulo, descricao, status: "a_fazer", ordem: 0, prazo: prazoParaGravar(prazo), responsavel_id: responsavel, solicitante: SOLICITANTE, prioridade: PRIORIDADE, tag: "Corrida de vendas" };
    let r = await admin.from("tarefas").insert({ ...base, colaborador_id: colaborador ?? null, colaboradores: colaborador ? [colaborador] : [] }).select("id").single();
    // Sem a migration 0099 não existe a lista de colaboradores.
    if (r.error) r = await admin.from("tarefas").insert({ ...base, colaborador_id: colaborador ?? null }).select("id").single();
    if (r.error) {
      console.error("[corrida encerrada]", r.error.message);
      await admin.from("comercial_corridas_avisos").delete().eq("chave", chave);
      continue;
    }
    const id = (r.data as { id: string }).id;
    criados++;
    await admin.from("comercial_corridas_avisos").update({ tarefa_id: id }).eq("chave", chave);
    await registrarEventosTarefa(id, solicitante ?? null, [{ campo: "criada", para: titulo, detalhe: "Gerada pelo fim da corrida de vendas" }]);

    const pessoas = Array.from(new Set([solicitante, responsavel, colaborador].filter((x): x is string => !!x)));
    const aviso = `Corrida encerrada: divulgar o ganhador (${c.hotel})`;
    const link = "/operacional?tarefa=" + id;
    await admin.from("notificacoes").insert(pessoas.map((destinatario_id) => ({ destinatario_id, tipo: "tarefa", titulo: aviso, link })));
    await enviarPush(pessoas, { titulo: aviso, corpo: `Card criado com prazo em ${formatarData(prazoParaGravar(prazo))}.`, url: link });
  }
  return criados;
}
