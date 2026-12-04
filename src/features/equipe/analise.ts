// Resumo do membro da equipe: contas e recomendações por regras (nada é enviado para IA). Só funções puras.
import type { FatorDisc } from "@/features/perfis/tipos";
import type { Ponto } from "./ponto";

export interface TarefaDoMembro {
  id: string;
  titulo: string;
  status: string;
  prazo: string | null; // aaaa-mm-dd (já em Brasília)
  tag: string | null;
  solicitante: string | null;
  criada: string; // aaaa-mm-dd
}

export interface ResumoTarefas {
  abertas: number;
  atrasadas: TarefaDoMembro[];
  aguardandoAprovacao: number;
  emAlteracao: number;
  paradas: number;
  concluidas: number;
  /** Criadas nos últimos 90 dias. */
  recentes: number;
  principaisAssuntos: [string, number][];
  principaisSolicitantes: [string, number][];
}

const ATIVAS = ["a_fazer", "em_andamento", "alteracoes", "aprovacao_gustavo", "aprovacao_thiago", "aprovacao_marco", "revisao"];
const menosDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

function maiores(valores: (string | null)[], max = 3): [string, number][] {
  const m = new Map<string, number>();
  for (const v of valores) if (v?.trim()) m.set(v.trim(), (m.get(v.trim()) ?? 0) + 1);
  return Array.from(m.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR")).slice(0, max);
}

export function resumirTarefas(tarefas: TarefaDoMembro[], hoje: string): ResumoTarefas {
  const abertas = tarefas.filter((t) => ATIVAS.includes(t.status));
  const noventa = menosDias(hoje, 90);
  const recentes = tarefas.filter((t) => t.criada >= noventa);
  return {
    abertas: abertas.length,
    atrasadas: abertas.filter((t) => t.prazo && t.prazo < hoje).sort((a, b) => a.prazo!.localeCompare(b.prazo!)),
    aguardandoAprovacao: abertas.filter((t) => t.status.startsWith("aprovacao_")).length,
    emAlteracao: abertas.filter((t) => t.status === "alteracoes").length,
    paradas: tarefas.filter((t) => t.status === "suspensa" || t.status === "cancelada").length,
    concluidas: tarefas.filter((t) => t.status === "concluida").length,
    recentes: recentes.length,
    principaisAssuntos: maiores(recentes.map((t) => t.tag)),
    principaisSolicitantes: maiores(recentes.map((t) => t.solicitante)),
  };
}

/** Como conduzir a conversa conforme o fator dominante (orientação geral do método DISC). */
export const CONDUCAO: Record<FatorDisc, string> = {
  D: "Vá direto ao ponto, mostre o resultado esperado e dê autonomia sobre o caminho. Combine metas claras e prazo.",
  I: "Comece pela relação, reconheça o que vai bem e construa o plano em conversa. Registre os combinados por escrito, curtos.",
  S: "Dê contexto e tempo para assimilar, mostre apoio e evite mudanças bruscas. Combine passos pequenos e acompanhe de perto.",
  C: "Leve fatos e números, explique o porquê e o critério de qualidade. Dê espaço para perguntas antes de fechar o combinado.",
};

export interface Recomendacao {
  tema: "Entregas" | "Ponto" | "Reconhecer";
  situacao: string;
  comoProceder: string;
}

/** Limites usados nas recomendações (aparecem na tela, em "Como esta análise é feita"). */
export const LIMITES = { atraso: 30, esquecimento: 5, foraDaJanela: 30, almocoLongo: 15, saldoNegativo: -4 * 60, saldoAlto: 16 * 60 };

const horas = (min: number) => `${String(Math.floor(Math.abs(min) / 60)).padStart(2, "0")}:${String(Math.abs(min) % 60).padStart(2, "0")}`;
const pct = (v: number) => `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

/** `ponto` em ordem cronológica. Atestados não geram recomendação: são questão de saúde, não de desempenho. */
export function recomendar(t: ResumoTarefas, ponto: Ponto[]): Recomendacao[] {
  const r: Recomendacao[] = [];
  const add = (tema: Recomendacao["tema"], situacao: string, comoProceder: string) => r.push({ tema, situacao, comoProceder });
  const ultimo = ponto[ponto.length - 1];
  const antes = ponto[ponto.length - 2];

  if (t.atrasadas.length > 0) {
    add("Entregas", `${t.atrasadas.length} ${t.atrasadas.length === 1 ? "tarefa atrasada" : "tarefas atrasadas"} no quadro.`, "Revisar uma a uma na próxima 1:1: o que trava, o que pode ser repactuado e o que precisa de ajuda ou redistribuição.");
  }
  if (t.emAlteracao >= 3) add("Entregas", `${t.emAlteracao} tarefas em alterações.`, "Conferir se o pedido chega claro (briefing, referência e critério de aprovação) antes de começar.");
  if (t.aguardandoAprovacao >= 5) add("Entregas", `${t.aguardandoAprovacao} tarefas esperando aprovação.`, "Combinar um horário fixo de aprovação com quem aprova, para a fila não travar as entregas.");
  if (t.abertas >= 15) add("Entregas", `${t.abertas} tarefas abertas ao mesmo tempo.`, "Priorizar juntos as próximas e avaliar redistribuição ou novos prazos.");

  if (ultimo) {
    if (!ultimo.jornada_flexivel && ultimo.pct_atraso !== null && Number(ultimo.pct_atraso) >= LIMITES.atraso) {
      add("Ponto", `Atraso na entrada em ${pct(ultimo.pct_atraso)} dos dias do último período.`, "Ouvir primeiro o que está acontecendo (deslocamento, rotina, horário combinado) e acordar uma meta para o próximo período.");
    }
    if (Number(ultimo.pct_esquecimento) >= LIMITES.esquecimento) {
      add("Ponto", `Marcações de ponto esquecidas em ${pct(ultimo.pct_esquecimento)} dos dias.`, "Combinar um lembrete (alarme no celular) e conferir as marcações no fim da semana.");
    }
    if (Number(ultimo.pct_almoco_fora) >= LIMITES.foraDaJanela) {
      add("Ponto", `Almoço fora da janela de 11:30 a 14:30 em ${pct(ultimo.pct_almoco_fora)} dos dias.`, "Verificar se a rotina da pessoa pede outro horário. Se pedir, alinhar com o RH; se não, combinar o retorno à janela.");
    }
    if (Number(ultimo.pct_almoco_acima) >= LIMITES.almocoLongo) {
      add("Ponto", `Almoço acima de 1h em ${pct(ultimo.pct_almoco_acima)} dos dias.`, "Relembrar o intervalo combinado e entender se houve motivo recorrente.");
    }
    if (ultimo.faltas > 0) add("Ponto", `${ultimo.faltas} falta(s) no último período.`, "Conversar em particular para entender o motivo antes de qualquer encaminhamento.");
    if (ultimo.divergencia > 0) add("Ponto", `${ultimo.divergencia} dia(s) de compensação sem cumprir.`, "Revisar o combinado de compensação e marcar as datas que faltam.");
    if (ultimo.saldo_minutos <= LIMITES.saldoNegativo) {
      add("Ponto", `Banco de horas negativo em ${horas(ultimo.saldo_minutos)}.`, "Montar um plano de compensação com datas, dentro das regras da empresa.");
    }
    if (ultimo.saldo_minutos >= LIMITES.saldoAlto) {
      add("Ponto", `Banco de horas acumulado em ${horas(ultimo.saldo_minutos)}.`, "Programar folgas compensatórias e verificar se há excesso de demanda.");
    }

    if (antes) {
      if (!ultimo.jornada_flexivel && ultimo.pct_atraso !== null && antes.pct_atraso !== null && Number(antes.pct_atraso) - Number(ultimo.pct_atraso) >= 10) {
        add("Reconhecer", `Os atrasos caíram de ${pct(antes.pct_atraso)} para ${pct(ultimo.pct_atraso)}.`, "Reconhecer a melhora e perguntar o que ajudou, para manter.");
      }
      if (Number(antes.pct_almoco_fora) - Number(ultimo.pct_almoco_fora) >= 20) {
        add("Reconhecer", `O almoço fora da janela caiu de ${pct(antes.pct_almoco_fora)} para ${pct(ultimo.pct_almoco_fora)}.`, "Reconhecer o ajuste de rotina.");
      }
    }
    if (!ultimo.jornada_flexivel && ultimo.dias_atraso === 0) add("Reconhecer", "Nenhum atraso no último período.", "Vale um elogio direto.");
  }
  if (t.abertas > 0 && t.atrasadas.length === 0) add("Reconhecer", "Nenhuma tarefa aberta está atrasada.", "Reconhecer a organização dos prazos.");
  return r;
}
