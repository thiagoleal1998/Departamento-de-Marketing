import { cn } from "@/lib/utils";
import { caiNoFimDeSemana, dataBr, diaDaSemana, feriadosDoAno } from "@/features/feriados/calendario";
import { ROTULO_MODALIDADE, modalidadeOuPadrao, textoJornada, type Modalidade } from "@/features/feriados/modalidade";

export interface EscaladoDashboard {
  data: string;
  profile_id: string;
  modalidade?: Modalidade;
  jornada_inicio?: string | null;
  jornada_fim?: string | null;
}

/** Feriados e pontos facultativos do período (um item por data). Sem nenhum no período, mostra o próximo. */
function proximosFeriados(hoje: string, limite: string, extras: { data: string; nome: string }[]) {
  const ano = Number(hoje.slice(0, 4));
  const todos = [...feriadosDoAno(ano), ...feriadosDoAno(ano + 1), ...extras]
    .filter((f) => f.data >= hoje)
    .sort((a, b) => a.data.localeCompare(b.data));
  const porData = new Map<string, string[]>();
  for (const f of todos) porData.set(f.data, [...(porData.get(f.data) ?? []), f.nome]);
  const datas = Array.from(porData, ([data, nomes]) => ({ data, nome: nomes.join(" · ") }));
  const noPeriodo = datas.filter((f) => f.data <= limite);
  return noPeriodo.length > 0 ? noPeriodo : datas.slice(0, 1);
}

/** Quem fica de plantão nos próximos feriados; sem ninguém escalado nem folga avisada, aparece "Não definida". */
export function EscalaProximosFeriados({
  hoje,
  limite,
  extras,
  escala,
  avisados,
  nome,
}: {
  hoje: string;
  limite: string;
  extras: { data: string; nome: string }[];
  escala: EscaladoDashboard[];
  /** Datas em que o time já foi avisado da folga. */
  avisados: string[];
  nome: (id: string) => string;
}) {
  return (
    <div className="mt-4 border-t pt-4">
      <h3 className="mb-2 text-sm font-semibold">Escala dos próximos feriados</h3>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {proximosFeriados(hoje, limite, extras).map((f) => {
          const plantao = escala.filter((e) => e.data === f.data);
          const todosDeFolga = plantao.length === 0 && avisados.includes(f.data);
          const indefinida = plantao.length === 0 && !todosDeFolga;
          return (
            <li key={f.data} className={cn("rounded-xl border p-3", indefinida && "border-dashed border-amber-400/70")}>
              <p className="text-sm font-semibold">{f.nome}</p>
              <p className="text-xs text-muted-foreground">
                <span className="capitalize">{diaDaSemana(f.data)}</span>, {dataBr(f.data)}
                {caiNoFimDeSemana(f.data) ? " · fim de semana" : ""}
              </p>
              {indefinida ? (
                <p className="mt-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Não definida</p>
              ) : todosDeFolga ? (
                <p className="mt-2 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">Todos de folga</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {plantao.map((e) => (
                    <li key={e.profile_id} className="flex items-baseline justify-between gap-2">
                      <span className="truncate">{nome(e.profile_id)}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{[ROTULO_MODALIDADE[modalidadeOuPadrao(e.modalidade)], textoJornada(e.jornada_inicio, e.jornada_fim)].filter(Boolean).join(" · ")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
