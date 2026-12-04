import "server-only";
import { criarClienteAdmin, servicoDisponivel } from "@/lib/supabase/admin";
import { enviarPush } from "@/lib/push";
import { hojeSP } from "@/features/divulgacao/tipos";
import { criarCardAutomatico, pessoasDosCards } from "@/features/antecipacao/card";
import { formatarData, prazoParaGravar } from "@/lib/utils";
import { buscarCondicoes } from "./condicoes";
import { corridasEncerradas, type Corrida } from "./corridas";

/** Corridas que terminaram antes disto são de quando o aviso ainda não existia: não geram card. */
const DESDE = "2026-12-04";
const DIAS_PRAZO = 7;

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
  const pessoas = await pessoasDosCards(admin);
  if (!pessoas) return 0;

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
    const id = await criarCardAutomatico(admin, pessoas, { titulo, descricao, prazo, tag: "Corrida de vendas", origem: "Gerada pelo fim da corrida de vendas" });
    if (!id) {
      await admin.from("comercial_corridas_avisos").delete().eq("chave", chave);
      continue;
    }
    criados++;
    await admin.from("comercial_corridas_avisos").update({ tarefa_id: id }).eq("chave", chave);
    const aviso = `Corrida encerrada: divulgar o ganhador (${c.hotel})`;
    const link = "/operacional?tarefa=" + id;
    await admin.from("notificacoes").insert(pessoas.todas.map((destinatario_id) => ({ destinatario_id, tipo: "tarefa", titulo: aviso, link })));
    await enviarPush(pessoas.todas, { titulo: aviso, corpo: `Card criado com prazo em ${formatarData(prazoParaGravar(prazo))}.`, url: link });
  }
  return criados;
}
