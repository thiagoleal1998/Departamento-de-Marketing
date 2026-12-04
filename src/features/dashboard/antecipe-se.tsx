import { BellRing } from "lucide-react";
import Link from "@/components/shared/link";
import { criarClienteServidor } from "@/lib/supabase/server";
import { hojeSP } from "@/features/divulgacao/tipos";
import { buscarImportantes } from "@/features/antecipacao/buscar";
import { DIAS_ANTES, ENTREGAS, ROTULO_IMPORTANTE, diasAte, quandoComeca } from "@/features/antecipacao/regras";
import { cn } from "@/lib/utils";

const curta = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

/** Painel inicial: o que começa nos próximos 7 dias, para a equipe se antecipar. Some quando não há nada. */
export async function AntecipeSe() {
  const hoje = hojeSP();
  const itens = await buscarImportantes(await criarClienteServidor(), hoje);
  if (itens.length === 0) return null;

  return (
    <section aria-label="Próximos 7 dias" className="space-y-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950 shadow-sm dark:bg-amber-950/40 dark:text-amber-100">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <BellRing className="size-5" /> Antecipe-se: começa nos próximos {DIAS_ANTES} dias
      </h2>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {itens.map((i) => (
          <li key={`${i.id}:${i.inicio}`} className="min-w-0">
            <Link href={i.link} className="flex h-full flex-col gap-1 rounded-xl border bg-card p-3 text-card-foreground transition-colors hover:bg-accent">
              <span className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {ROTULO_IMPORTANTE[i.tipo]}
                <span className={cn("whitespace-nowrap rounded-full px-2 py-0.5 normal-case", diasAte(hoje, i.inicio) <= 2 ? "bg-red-100 text-red-900" : "bg-amber-100 text-amber-900")}>{quandoComeca(hoje, i.inicio)}</span>
              </span>
              <span className="break-words text-sm font-semibold">{i.nome}</span>
              <span className="text-xs text-muted-foreground">
                {i.fim > i.inicio ? `${curta(i.inicio)} a ${curta(i.fim)}` : curta(i.inicio)}
                {ENTREGAS[i.tipo] ? ` · ${ENTREGAS[i.tipo]!.length} entregas` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
