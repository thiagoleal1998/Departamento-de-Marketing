import { AlertTriangle, CheckCircle2, OctagonAlert, Users } from "lucide-react";
import { criarClienteServidor } from "@/lib/supabase/server";
import { hojeSP, dataBr } from "@/features/divulgacao/tipos";
import { cn } from "@/lib/utils";
import { GraficoColunas, Indicador } from "./graficos";
import { EditarBaseLeads, type PosicaoAtual } from "./base-leads-form";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const rotuloMes = (aaaaMm: string) => `${MESES[Number(aaaaMm.slice(5, 7)) - 1]}/${aaaaMm.slice(0, 4)}`;
const n = (v: number) => v.toLocaleString("pt-BR");
const um = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** O mês atual e os 17 anteriores, para o formulário. */
function mesesRecentes(hoje: string) {
  const [a, m] = hoje.split("-").map(Number);
  return Array.from({ length: 18 }, (_, i) => {
    const valor = new Date(Date.UTC(a, m - 1 - i, 1)).toISOString().slice(0, 7);
    return { valor, rotulo: rotuloMes(valor) };
  });
}

/** Base de leads do RD Station: entradas por mês, tamanho da base e uso da franquia do plano. */
export async function BaseDeLeads() {
  const supabase = await criarClienteServidor();
  const [mesesR, posicaoR] = await Promise.all([
    supabase.from("rd_leads_mensais").select("mes, novos").order("mes", { ascending: false }).limit(12),
    supabase.from("rd_base_posicoes").select("referencia, total, ativos, plano, limite_ativos").order("referencia", { ascending: false }).limit(1),
  ]);

  if (mesesR.error || posicaoR.error) {
    return <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Base de leads: rode a migration 0100 no Supabase para ativar este bloco.</p>;
  }

  const meses = ((mesesR.data as { mes: string; novos: number }[] | null) ?? []).slice().reverse();
  const posicao = ((posicaoR.data as (PosicaoAtual & { referencia: string })[] | null) ?? [])[0] ?? null;
  const ultimos = meses.slice(-3);
  const media = ultimos.length ? Math.round(ultimos.reduce((t, m) => t + m.novos, 0) / ultimos.length) : 0;

  /** Variação sobre o mês anterior, quando ele é mesmo o mês imediatamente antes. */
  const variacao = (i: number) => {
    const atual = meses[i];
    const antes = meses[i - 1];
    if (!antes || antes.novos === 0) return null;
    const [a, m] = atual.mes.split("-").map(Number);
    if (new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 10) !== antes.mes) return null;
    return ((atual.novos - antes.novos) / antes.novos) * 100;
  };

  const uso = posicao ? (posicao.ativos / posicao.limite_ativos) * 100 : 0;
  const folga = posicao ? posicao.limite_ativos - posicao.ativos : 0;
  const nivel =
    folga < 0
      ? { texto: "Limite ultrapassado", icone: OctagonAlert, cor: "text-red-600 dark:text-red-400", barra: "bg-red-600" }
      : uso >= 90
        ? { texto: "Perto do limite", icone: AlertTriangle, cor: "text-amber-600 dark:text-amber-400", barra: "bg-amber-500" }
        : { texto: "Dentro do limite", icone: CheckCircle2, cor: "text-emerald-600 dark:text-emerald-400", barra: "bg-emerald-500" };
  const Icone = nivel.icone;

  return (
    <section className="space-y-3">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Users className="size-4 text-primary" /> Base de leads
        </h2>
        {posicao ? <p className="text-xs text-muted-foreground">Base na posição de {dataBr(posicao.referencia)} · números informados pela liderança</p> : null}
      </header>

      {posicao ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador rotulo="Total de leads na base" valor={n(posicao.total)} detalhe={`${n(posicao.total - posicao.ativos)} não ativos`} />
            <Indicador rotulo="Leads ativos (RD Station)" valor={n(posicao.ativos)} detalhe={posicao.total ? `${um((posicao.ativos / posicao.total) * 100)}% da base` : undefined} />
            <Indicador rotulo={`Franquia do plano ${posicao.plano}`} valor={n(posicao.limite_ativos)} detalhe="leads ativos contemplados" />
            <Indicador
              rotulo={folga < 0 ? "Acima da franquia" : "Folga até o limite"}
              valor={n(Math.abs(folga))}
              detalhe="leads ativos"
              tom={uso >= 90 ? "atencao" : "bom"}
            />
          </div>

          <div className="space-y-2 rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold">Uso da franquia: {um(uso)}%</span>
              <span className={cn("flex items-center gap-1.5 text-xs font-semibold", nivel.cor)}>
                <Icone className="size-4" aria-hidden /> {nivel.texto}
              </span>
            </div>
            <div
              className="h-3 overflow-hidden rounded-full bg-muted"
              role="meter"
              aria-label="Uso da franquia de leads ativos"
              aria-valuemin={0}
              aria-valuemax={posicao.limite_ativos}
              aria-valuenow={Math.min(posicao.ativos, posicao.limite_ativos)}
            >
              <div className={cn("h-full rounded-full", nivel.barra)} style={{ width: `${Math.min(100, uso)}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">
              {n(posicao.ativos)} de {n(posicao.limite_ativos)} leads ativos.
              {folga > 0 && media > 0
                ? ` A folga equivale a cerca de ${um(folga / (media / 30))} dias de novos cadastros no ritmo médio recente. É uma referência, não uma previsão: nem todo cadastro continua ativo.`
                : ""}
            </p>
          </div>
        </>
      ) : null}

      {ultimos.length > 0 ? (
        <div className="grid gap-3 lg:grid-cols-[1fr_2fr]">
          <div className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
            <h3 className="text-sm font-semibold">Novos leads nos últimos {ultimos.length} meses</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-1.5 font-medium">Mês</th>
                  <th className="py-1.5 text-right font-medium">Novos leads</th>
                  <th className="py-1.5 text-right font-medium">Sobre o mês anterior</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {ultimos.map((m) => {
                  const v = variacao(meses.indexOf(m));
                  return (
                    <tr key={m.mes}>
                      <td className="py-1.5">{rotuloMes(m.mes)}</td>
                      <td className="py-1.5 text-right font-medium tabular-nums">{n(m.novos)}</td>
                      <td className="py-1.5 text-right text-xs tabular-nums text-muted-foreground">{v === null ? "—" : `${v > 0 ? "+" : ""}${um(v)}%`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="text-xs text-muted-foreground">
              Soma: {n(ultimos.reduce((t, m) => t + m.novos, 0))} · média de {n(media)} por mês.
            </p>
          </div>
          <GraficoColunas titulo="Entrada de novos cadastros" rotulos={meses.map((m) => rotuloMes(m.mes))} series={[{ nome: "Novos leads", valores: meses.map((m) => m.novos) }]} />
        </div>
      ) : null}

      <EditarBaseLeads meses={mesesRecentes(hojeSP())} hoje={hojeSP()} atual={posicao} />
    </section>
  );
}
