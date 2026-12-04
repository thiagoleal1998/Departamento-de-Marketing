import { ArrowRight, Gift, Megaphone, Trophy } from "lucide-react";
import { criarClienteServidor } from "@/lib/supabase/server";
import Link from "@/components/shared/link";
import { buscarCondicoes } from "@/features/comercial/condicoes";
import { LINK_CORRIDAS, corridasVigentes, type Corrida } from "@/features/comercial/corridas";
import { hojeSP } from "@/features/divulgacao/tipos";
import { cn } from "@/lib/utils";

const curta = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const dias = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);

function prazo(c: Corrida, hoje: string): { texto: string; classe: string } {
  if (c.inicio && c.inicio > hoje) {
    const n = dias(hoje, c.inicio);
    return { texto: n === 1 ? "Começa amanhã" : `Começa em ${n} dias`, classe: "bg-sky-100 text-sky-900" };
  }
  const n = dias(hoje, c.fim);
  if (n === 0) return { texto: "Termina hoje", classe: "bg-red-100 text-red-900" };
  const texto = n === 1 ? "Termina amanhã" : `Faltam ${n} dias`;
  return { texto, classe: n <= 7 ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900" };
}

/** Ganhadores que ainda faltam divulgar (card aberto). Sem a migration 0105, nada. */
async function faltamDivulgar(): Promise<{ id: string; hotel: string }[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("comercial_corridas_avisos").select("hotel, tarefa_id").not("tarefa_id", "is", null).order("fim", { ascending: false }).limit(50);
  const avisos = (data as { hotel: string; tarefa_id: string }[] | null) ?? [];
  if (avisos.length === 0) return [];
  // A RLS das tarefas decide quem vê cada card.
  const { data: tarefas } = await supabase.from("tarefas").select("id").in("id", avisos.map((a) => a.tarefa_id)).not("status", "in", "(concluida,cancelada)");
  const abertas = new Set(((tarefas as { id: string }[] | null) ?? []).map((t) => t.id));
  return avisos.filter((a) => abertas.has(a.tarefa_id)).map((a) => ({ id: a.tarefa_id, hotel: a.hotel }));
}

/** Painel inicial: corridas de vendas em período de vendas ou que ainda vão começar. */
export async function CorridasDeVendas() {
  const [{ dados, erro }, pendentes] = await Promise.all([buscarCondicoes(), faltamDivulgar()]);
  const hoje = hojeSP();
  const { corridas, semPeriodo } = corridasVigentes(dados?.corridas ?? [], hoje);

  return (
    <section aria-label="Corridas de vendas" className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Trophy className="size-5 text-amber-500" /> Corridas de vendas
        </h2>
        <span className="text-xs text-muted-foreground">em andamento e próximas</span>
        <Link href={LINK_CORRIDAS} className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
          Ver todas <ArrowRight className="size-3" />
        </Link>
      </div>

      {pendentes.length > 0 ? (
        <div className="space-y-1 rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
          <p className="flex items-center gap-2 font-semibold">
            <Megaphone className="size-4" /> Falta divulgar o ganhador
          </p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {pendentes.map((p) => (
              <li key={p.id}>
                <Link href={`/operacional?tarefa=${p.id}`} className="font-medium underline">
                  {p.hotel}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {erro ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">{erro}</p>
      ) : corridas.length === 0 ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Nenhuma corrida de vendas em andamento ou programada.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {corridas.map((c, i) => {
            const p = prazo(c, hoje);
            return (
              <li key={`${c.hotel}-${i}`} className="min-w-0 space-y-2 rounded-xl border p-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 break-words font-semibold leading-tight">{c.hotel}</h3>
                  <span className={cn("shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold", p.classe)}>{p.texto}</span>
                </div>
                {c.condicao ? <p className="text-sm">{c.condicao}</p> : null}
                {c.premio ? (
                  <p className="flex items-start gap-1.5 text-sm font-medium">
                    <Gift className="mt-0.5 size-4 shrink-0 text-amber-500" /> {c.premio}
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  Vendas: {c.inicio ? `${curta(c.inicio)} a ${curta(c.fim)}` : `até ${curta(c.fim)}`}
                  {c.hospedagem ? ` · Hospedagem: ${c.hospedagem}` : ""}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {semPeriodo.length > 0 ? <p className="text-xs text-muted-foreground">Sem período de vendas legível na planilha: {semPeriodo.join(", ")}.</p> : null}
    </section>
  );
}
