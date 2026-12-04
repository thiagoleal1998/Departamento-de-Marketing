import "server-only";
import { criarClienteAdmin, servicoDisponivel } from "@/lib/supabase/admin";
import { enviarPush } from "@/lib/push";
import { hojeSP } from "@/features/divulgacao/tipos";
import { formatarData, prazoParaGravar } from "@/lib/utils";
import { proximoDiaUtil } from "@/features/folgas/tipos";
import { buscarImportantes } from "./buscar";
import { criarCardAutomatico, pessoasDosCards } from "./card";
import { ENTREGAS, ROTULO_IMPORTANTE, cardTmjlv, quandoComeca, somarDias } from "./regras";

type Admin = ReturnType<typeof criarClienteAdmin>;

/** Dias depois do término para entregar (cai para o dia útil seguinte se for fim de semana ou feriado). */
const DIAS_APOS_TERMINO = 4;

const data = (d: string) => formatarData(prazoParaGravar(d));

/** Reserva a chave; falso quando já foi feito (ou quando a migration 0106 não foi rodada). */
async function reservar(admin: Admin, chave: string): Promise<boolean> {
  const { error } = await admin.from("avisos_automaticos").insert({ chave });
  if (error && error.code !== "23505") console.error("[antecipação]", error.message);
  return !error;
}

async function avisar(admin: Admin, ids: string[], tipo: string, titulo: string, corpo: string, link: string) {
  if (ids.length === 0) return;
  await admin.from("notificacoes").insert(ids.map((destinatario_id) => ({ destinatario_id, tipo, titulo, link })));
  await enviarPush(ids, { titulo, corpo, url: link });
}

/**
 * Roda no agendador diário: avisa a equipe uma semana antes do que é importante, cria os cards de
 * eventos, feiras, famtours e treinamentos, e o card mensal do #TMJLV. Seguro de repetir.
 */
export async function executarAntecipacao(): Promise<{ avisos: number; cards: number }> {
  const feito = { avisos: 0, cards: 0 };
  if (!servicoDisponivel()) return feito;
  const admin = criarClienteAdmin();
  const semTabela = (await admin.from("avisos_automaticos").select("chave").limit(1)).error;
  if (semTabela) return feito;

  const hoje = hojeSP();
  const { data: perfis } = await admin.from("profiles").select("id").eq("ativo", true);
  const equipe = ((perfis as { id: string }[] | null) ?? []).map((p) => p.id);
  const pessoas = await pessoasDosCards(admin);

  const { data: extras } = await admin.from("feriados_extras").select("data").gte("data", hoje);
  const feriados = ((extras as { data: string }[] | null) ?? []).map((x) => x.data);

  for (const item of await buscarImportantes(admin, hoje)) {
    const rotulo = ROTULO_IMPORTANTE[item.tipo];
    // A data entra na chave do aviso: se mudar, avisa de novo.
    if (await reservar(admin, `alerta:${item.id}:${item.inicio}`)) {
      await avisar(admin, equipe, "antecipacao", `${quandoComeca(hoje, item.inicio)}: ${rotulo} · ${item.nome}`, `Começa em ${data(item.inicio)}. Hora de se antecipar.`, item.link);
      feito.avisos++;
    }
    if (!pessoas) continue;
    const novos: string[] = [];
    const prazo = proximoDiaUtil(somarDias(item.fim, DIAS_APOS_TERMINO - 1), feriados);
    for (const entrega of ENTREGAS[item.tipo] ?? []) {
      const chave = `card:${item.id}:${entrega}`;
      if (!(await reservar(admin, chave))) continue;
      const periodo = item.fim > item.inicio ? `de **${data(item.inicio)}** a **${data(item.fim)}**` : `em **${data(item.inicio)}**`;
      const id = await criarCardAutomatico(admin, pessoas, {
        titulo: `${entrega}: ${rotulo} ${item.nome}`,
        descricao: `${rotulo} **${item.nome}**, ${periodo}.\n\n**Entrega deste card:** ${entrega}.`,
        prazo,
        tag: rotulo,
        origem: "Gerada uma semana antes do início",
      });
      if (!id) {
        await admin.from("avisos_automaticos").delete().eq("chave", chave);
        continue;
      }
      await admin.from("avisos_automaticos").update({ tarefa_id: id }).eq("chave", chave);
      novos.push(id);
    }
    if (novos.length > 0) {
      feito.cards += novos.length;
      await avisar(admin, pessoas.todas, "tarefa", `${novos.length} card(s) criados: ${rotulo} ${item.nome}`, `Prazo em ${data(prazo)}.`, "/operacional");
    }
  }

  const tmj = cardTmjlv(hoje);
  if (tmj && pessoas && (await reservar(admin, tmj.chave))) {
    const id = await criarCardAutomatico(admin, pessoas, {
      titulo: tmj.titulo,
      descricao: "Envio mensal dos ganhadores do **#TMJLV**, na primeira semana do mês.",
      prazo: tmj.prazo,
      tag: "#TMJLV",
      origem: "Gerada mensalmente",
    });
    if (!id) await admin.from("avisos_automaticos").delete().eq("chave", tmj.chave);
    else {
      await admin.from("avisos_automaticos").update({ tarefa_id: id }).eq("chave", tmj.chave);
      feito.cards++;
      await avisar(admin, pessoas.todas, "tarefa", tmj.titulo, `Card criado com prazo em ${data(tmj.prazo)}.`, "/operacional?tarefa=" + id);
    }
  }
  return feito;
}
