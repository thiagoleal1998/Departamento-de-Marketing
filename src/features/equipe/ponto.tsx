import { Clock } from "lucide-react";
import { Indicador } from "@/features/relatorios/graficos";
import { dataBr } from "@/features/divulgacao/tipos";
import { cn } from "@/lib/utils";

export interface Ponto {
  inicio: string;
  fim: string;
  saldo_minutos: number;
  ausencias: number;
  pct_ausencia: number;
  dias_atestado: number;
  pct_atestado: number;
  faltas: number;
  dias_sem_marcacao: number | null;
  jornada_flexivel: boolean;
  dias_atraso: number | null;
  pct_atraso: number | null;
  dias_asterisco: number;
  marcacoes_ausentes: number;
  pct_esquecimento: number;
  almoco_acima: number;
  pct_almoco_acima: number;
  almoco_fora: number;
  pct_almoco_fora: number;
  sabados: number;
  comp_esperada: number;
  comp_cumprida: number;
  divergencia: number;
}

const pct = (v: number | null) => (v === null ? "—" : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);

export function saldo(minutos: number) {
  const m = Math.abs(minutos);
  return `${minutos < 0 ? "−" : "+"}${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

const comPct = (quantidade: number | null, percentual: number | null) => (quantidade === null ? "—" : `${quantidade} (${pct(percentual)})`);
const FLEXIVEL = "Jornada flexível";

const LINHAS: [string, (p: Ponto) => string][] = [
  ["Saldo do banco de horas", (p) => saldo(p.saldo_minutos)],
  ["Ausências gerais", (p) => comPct(p.ausencias, p.pct_ausencia)],
  ["Dias de atestado", (p) => comPct(p.dias_atestado, p.pct_atestado)],
  ["Faltas", (p) => String(p.faltas)],
  ["Dias sem marcação para conferir", (p) => (p.dias_sem_marcacao === null ? "—" : String(p.dias_sem_marcacao))],
  ["Dias com atraso (tolerância de 10 min)", (p) => (p.jornada_flexivel ? FLEXIVEL : comPct(p.dias_atraso, p.pct_atraso))],
  ["Dias com *", (p) => String(p.dias_asterisco)],
  ["Marcações ausentes (esquecimento)", (p) => comPct(p.marcacoes_ausentes, p.pct_esquecimento)],
  ["Almoço acima de 1h", (p) => comPct(p.almoco_acima, p.pct_almoco_acima)],
  ["Almoço fora da janela (11:30 a 14:30)", (p) => comPct(p.almoco_fora, p.pct_almoco_fora)],
  ["Sábados trabalhados", (p) => String(p.sabados)],
  ["Dias de compensação esperados", (p) => String(p.comp_esperada)],
  ["Dias de compensação cumpridos", (p) => String(p.comp_cumprida)],
  ["Divergência de compensação", (p) => String(p.divergencia)],
];

const periodo = (p: Ponto) => `${dataBr(p.inicio).slice(0, 5)} a ${dataBr(p.fim)}`;

/** Indicadores de ponto de uma pessoa: destaque do período mais recente e comparação entre os períodos. */
export function IndicadoresDePonto({ periodos }: { periodos: Ponto[] }) {
  const ordem = [...periodos].sort((a, b) => a.inicio.localeCompare(b.inicio));
  const ultimo = ordem[ordem.length - 1];

  return (
    <section className="space-y-3">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Clock className="size-4 text-primary" /> Indicadores de ponto
        </h2>
        {ultimo ? <p className="text-xs text-muted-foreground">Período mais recente: {periodo(ultimo)}</p> : null}
      </header>

      {!ultimo ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhum indicador de ponto disponível para esta pessoa.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador rotulo="Saldo do banco de horas" valor={saldo(ultimo.saldo_minutos)} tom={ultimo.saldo_minutos < 0 ? "atencao" : "bom"} />
            <Indicador
              rotulo="Dias com atraso"
              valor={ultimo.jornada_flexivel ? "—" : String(ultimo.dias_atraso ?? "—")}
              detalhe={ultimo.jornada_flexivel ? FLEXIVEL : pct(ultimo.pct_atraso)}
            />
            <Indicador rotulo="Marcações ausentes" valor={String(ultimo.marcacoes_ausentes)} detalhe={pct(ultimo.pct_esquecimento)} />
            <Indicador rotulo="Almoço fora da janela" valor={String(ultimo.almoco_fora)} detalhe={pct(ultimo.pct_almoco_fora)} />
          </div>

          <div className="overflow-x-auto rounded-xl border bg-card p-4 shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="py-1.5 pr-3 text-left font-medium">Indicador</th>
                  {ordem.map((p) => (
                    <th key={p.inicio} className="whitespace-nowrap px-2 py-1.5 text-right font-medium">
                      {periodo(p)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {LINHAS.map(([rotulo, valor], i) => (
                  <tr key={rotulo}>
                    <td className="py-1.5 pr-3">{rotulo}</td>
                    {ordem.map((p) => (
                      <td key={p.inicio} className={cn("whitespace-nowrap px-2 py-1.5 text-right tabular-nums", i === 0 && (p.saldo_minutos < 0 ? "font-semibold text-red-600 dark:text-red-400" : "font-semibold text-emerald-600 dark:text-emerald-400"))}>
                        {valor(p)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-muted-foreground">
              Fonte: relatórios de ponto. Cada coluna é um período de apuração; pode haver meses sem relatório carregado entre elas. Informações confidenciais.
            </p>
          </div>
        </>
      )}
    </section>
  );
}
