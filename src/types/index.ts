import type { BadgeProps } from "@/components/ui/badge";

type BadgeVariant = NonNullable<BadgeProps["variant"]>;

/* ------------------------------------------------------------------ */
/* Perfis de usuário                                                   */
/* ------------------------------------------------------------------ */
export type Papel = "gerente" | "lider" | "colaborador";

export const PAPEL_LABEL: Record<Papel, string> = {
  gerente: "Gerente",
  lider: "Líder",
  colaborador: "Colaborador",
};

/* ------------------------------------------------------------------ */
/* Chamados                                                            */
/* ------------------------------------------------------------------ */
export type ChamadoStatus =
  | "aberto"
  | "em_triagem"
  | "em_andamento"
  | "aguardando"
  | "resolvido"
  | "fechado";

export type ChamadoPrioridade = "baixa" | "media" | "alta" | "urgente";

export type AprovacaoStatus = "pendente" | "aprovado" | "reprovado";

export const APROVACAO_META: Record<
  AprovacaoStatus,
  { label: string; variant: BadgeVariant }
> = {
  pendente: { label: "Aguardando aprovação", variant: "warning" },
  aprovado: { label: "Aprovado", variant: "success" },
  reprovado: { label: "Reprovado", variant: "danger" },
};

export type ChamadoTipo =
  | "criacao_peca"
  | "alteracao"
  | "correcao"
  | "material_grafico"
  | "revisao"
  | "aprovacao"
  | "suporte"
  | "outro";

export const CHAMADO_STATUS_META: Record<
  ChamadoStatus,
  { label: string; variant: BadgeVariant; ordem: number }
> = {
  aberto: { label: "Aberto", variant: "info", ordem: 0 },
  em_triagem: { label: "Em triagem", variant: "secondary", ordem: 1 },
  em_andamento: { label: "Em andamento", variant: "warning", ordem: 2 },
  aguardando: { label: "Aguardando", variant: "muted", ordem: 3 },
  resolvido: { label: "Resolvido", variant: "success", ordem: 4 },
  fechado: { label: "Fechado", variant: "outline", ordem: 5 },
};

export const CHAMADO_STATUS_FLUXO: ChamadoStatus[] = [
  "aberto",
  "em_triagem",
  "em_andamento",
  "aguardando",
  "resolvido",
  "fechado",
];

export const CHAMADO_PRIORIDADE_META: Record<
  ChamadoPrioridade,
  { label: string; variant: BadgeVariant }
> = {
  baixa: { label: "Baixa", variant: "muted" },
  media: { label: "Média", variant: "info" },
  alta: { label: "Alta", variant: "warning" },
  urgente: { label: "Urgente", variant: "danger" },
};

export const CHAMADO_TIPO_LABEL: Record<ChamadoTipo, string> = {
  criacao_peca: "Criação de peça",
  alteracao: "Alteração",
  correcao: "Correção",
  material_grafico: "Material gráfico",
  revisao: "Revisão",
  aprovacao: "Aprovação",
  suporte: "Suporte",
  outro: "Outro",
};

/* ------------------------------------------------------------------ */
/* Tarefas (kanban)                                                    */
/* ------------------------------------------------------------------ */
export type TarefaStatus =
  | "a_fazer"
  | "em_andamento"
  | "alteracoes"
  | "aprovacao_gustavo"
  | "aprovacao_thiago"
  | "aprovacao_marco"
  | "revisao"
  | "concluida"
  | "suspensa"
  | "cancelada";

export const TAREFA_STATUS_META: Record<
  TarefaStatus,
  { label: string; variant: BadgeVariant }
> = {
  a_fazer: { label: "Não iniciado", variant: "muted" },
  em_andamento: { label: "Em andamento", variant: "warning" },
  alteracoes: { label: "Alterações", variant: "warning" },
  aprovacao_gustavo: { label: "Em aprovação - Gustavo", variant: "info" },
  aprovacao_thiago: { label: "Em aprovação - Thiago", variant: "info" },
  aprovacao_marco: { label: "Em aprovação - Marco", variant: "info" },
  revisao: { label: "Em revisão", variant: "info" },
  concluida: { label: "Concluído", variant: "success" },
  suspensa: { label: "Suspenso", variant: "secondary" },
  cancelada: { label: "Cancelado", variant: "danger" },
};

/**
 * Status em que a tarefa ainda está em aberto (conta como pendente e pode atrasar). Filtre o banco por esta lista,
 * nunca por "diferente de concluída": assim Suspenso e Cancelado ficam de fora, mesmo antes da migration 0097.
 */
export const STATUS_ATIVOS: TarefaStatus[] = ["a_fazer", "em_andamento", "alteracoes", "aprovacao_gustavo", "aprovacao_thiago", "aprovacao_marco", "revisao"];
export const tarefaAtiva = (s: string) => (STATUS_ATIVOS as string[]).includes(s);
/** Suspensa ou cancelada: exige motivo. */
export const tarefaParada = (s: string) => s === "suspensa" || s === "cancelada";

/* ------------------------------------------------------------------ */
/* Feedbacks e Desenvolvimento                                         */
/* ------------------------------------------------------------------ */
export type FeedbackStatus = "rascunho" | "realizado";

export const FEEDBACK_STATUS_META: Record<
  FeedbackStatus,
  { label: string; variant: BadgeVariant }
> = {
  rascunho: { label: "Rascunho", variant: "muted" },
  realizado: { label: "Realizado", variant: "success" },
};

/* ------------------------------------------------------------------ */
/* Projetos maiores                                                    */
/* ------------------------------------------------------------------ */
export type ProjetoStatus =
  | "planejamento"
  | "em_andamento"
  | "concluido"
  | "cancelado";

export const PROJETO_STATUS_META: Record<
  ProjetoStatus,
  { label: string; variant: BadgeVariant }
> = {
  planejamento: { label: "Planejamento", variant: "info" },
  em_andamento: { label: "Em andamento", variant: "warning" },
  concluido: { label: "Concluído", variant: "success" },
  cancelado: { label: "Cancelado", variant: "muted" },
};

export type EtapaStatus = "a_fazer" | "em_andamento" | "concluida";

export const ETAPA_STATUS_META: Record<
  EtapaStatus,
  { label: string; variant: BadgeVariant }
> = {
  a_fazer: { label: "A fazer", variant: "muted" },
  em_andamento: { label: "Em andamento", variant: "warning" },
  concluida: { label: "Concluída", variant: "success" },
};

export type PlanoAcaoStatus = "aberto" | "em_andamento" | "concluido";

export const PLANO_STATUS_META: Record<
  PlanoAcaoStatus,
  { label: string; variant: BadgeVariant }
> = {
  aberto: { label: "Aberto", variant: "info" },
  em_andamento: { label: "Em andamento", variant: "warning" },
  concluido: { label: "Concluído", variant: "success" },
};
