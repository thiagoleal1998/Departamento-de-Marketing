/** Colaboradores de um card: a lista (migration 0099) ou, sem ela, o colaborador único. */

export const MAX_COLABORADORES = 10;

export function colaboradoresDe(t: { colaborador_id?: unknown; colaboradores?: unknown }): string[] {
  const lista = Array.isArray(t.colaboradores) ? t.colaboradores.filter((x): x is string => typeof x === "string" && !!x) : [];
  if (lista.length > 0) return lista;
  return typeof t.colaborador_id === "string" && t.colaborador_id ? [t.colaborador_id] : [];
}

/** Sem repetidos, sem o responsável e dentro do limite. */
export const limparColaboradores = (ids: readonly string[], responsavel: string | null | undefined): string[] =>
  Array.from(new Set(ids.filter((id) => !!id && id !== responsavel))).slice(0, MAX_COLABORADORES);
