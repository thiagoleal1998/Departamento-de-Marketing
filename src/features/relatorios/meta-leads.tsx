import { AlertTriangle, Target } from "lucide-react";
import { criarClienteServidor } from "@/lib/supabase/server";
import { dataBr, hojeSP } from "@/features/divulgacao/tipos";
import { cn } from "@/lib/utils";
import { Indicador } from "./graficos";
import { EditarMeta } from "./base-leads-form";
import { BuscarAnoRD } from "./rd-ano-botoes";
import { leadsDaPlanilha } from "./leads-planilha";
import { funilConfere, mesesDaMeta, quandoAtinge, ritmoAtual, type Posicao } from "./projecao";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const rotulo = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(0, 4)}`;
const n = (v: number) => v.toLocaleString("pt-BR");
const sinal = (v: number) => `${v > 0 ? "+" : ""}${n(v)}`;
const um = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const mesSP = (iso: string) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date(iso)).slice(0, 7);

interface Api {
  mes: string;
  funil_contatos: number | null;
  auto_descadastros: number | null;
  auto_spam: number | null;
  auto_rejeitados: number | null;
  completo: boolean;
}

interface Saidas {
  descadastros: number;
  spam: number;
  rejeitados: number;
}

/** Meta de leads ativos (com projeção e acompanhamento) e o histórico mês a mês do ano. */
export async function MetaEHistorico() {
  const hoje = hojeSP();
  const ano = Number(hoje.slice(0, 4));
  const supabase = await criarClienteServidor();
  const [metaR, posR, novosR, apiR, emailsR, planilha] = await Promise.all([
    supabase.from("rd_meta").select("alvo_ativos, base_referencia, base_ativos, ritmo_mensal").eq("id", 1).maybeSingle(),
    supabase.from("rd_base_posicoes").select("referencia, ativos, limite_ativos, plano").order("referencia", { ascending: true }).limit(1000),
    supabase.from("rd_leads_mensais").select("mes, novos").order("mes", { ascending: true }).limit(120),
    supabase.from("rd_mensal_api").select("mes, funil_contatos, auto_descadastros, auto_spam, auto_rejeitados, completo").gte("mes", `${ano}-01-01`),
    supabase.from("rd_emails").select("enviado_em, descadastros, spam, rejeitados").gte("enviado_em", `${ano}-01-01T00:00:00-03:00`).order("enviado_em", { ascending: false }).limit(1000),
    leadsDaPlanilha(),
  ]);
  const daPlanilha = "dados" in planilha ? planilha.dados.porAno[ano] ?? null : null;
  // Sem a 0100 o bloco "Base de leads" já avisa.
  if (posR.error || novosR.error) return null;
  if (metaR.error || apiR.error) {
    return <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Meta e histórico do ano: rode a migration 0101 no Supabase para ativar.</p>;
  }

  const posicoes = (posR.data as (Posicao & { limite_ativos: number; plano: string })[] | null) ?? [];
  const informados = new Map(((novosR.data as { mes: string; novos: number }[] | null) ?? []).map((x) => [x.mes.slice(0, 7), x.novos]));
  const api = new Map(((apiR.data as Api[] | null) ?? []).map((x) => [x.mes.slice(0, 7), x]));
  const funil = new Map(Array.from(api.values()).filter((x) => x.funil_contatos !== null).map((x) => [x.mes.slice(0, 7), x.funil_contatos!]));
  const confere = funilConfere(informados, funil);

  const campanhas = new Map<string, Saidas>();
  for (const e of (emailsR.data as { enviado_em: string | null; descadastros: number | null; spam: number | null; rejeitados: number | null }[] | null) ?? []) {
    if (!e.enviado_em) continue;
    const m = mesSP(e.enviado_em);
    const s = campanhas.get(m) ?? { descadastros: 0, spam: 0, rejeitados: 0 };
    s.descadastros += e.descadastros ?? 0;
    s.spam += e.spam ?? 0;
    s.rejeitados += e.rejeitados ?? 0;
    campanhas.set(m, s);
  }

  const mesAtual = hoje.slice(0, 7);
  const meses = Array.from({ length: Number(hoje.slice(5, 7)) }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);
  const linhas = meses.map((mes) => {
    const c = campanhas.get(mes);
    const a = api.get(mes);
    const temAutomacao = a?.auto_descadastros !== null && a?.auto_descadastros !== undefined;
    const saidas: Saidas | null =
      c || temAutomacao
        ? {
            descadastros: (c?.descadastros ?? 0) + (a?.auto_descadastros ?? 0),
            spam: (c?.spam ?? 0) + (a?.auto_spam ?? 0),
            rejeitados: (c?.rejeitados ?? 0) + (a?.auto_rejeitados ?? 0),
          }
        : null;
    const informado = informados.get(mes);
    const doFunil = funil.get(mes);
    // A planilha é a fonte dos novos leads; sem ela, o informado e depois o funil.
    const novos = daPlanilha ? daPlanilha[Number(mes.slice(5)) - 1] : informado ?? doFunil ?? null;
    return { mes, novos, peloFunil: !daPlanilha && informado === undefined && doFunil !== undefined, saidas, completo: !!a?.completo };
  });

  // Estimativa de crescimento: novos leads menos descadastros e spam, nos três últimos meses fechados com dados.
  const fechados = linhas.filter((l) => l.mes < mesAtual);
  const media = (v: number[]) => (v.length ? Math.round(v.reduce((t, x) => t + x, 0) / v.length) : 0);
  const mediaNovos = media(fechados.filter((l) => l.novos !== null).slice(-3).map((l) => l.novos!));
  const mediaSaidas = media(fechados.filter((l) => l.saidas).slice(-3).map((l) => l.saidas!.descadastros + l.saidas!.spam));

  const meta = metaR.data as { alvo_ativos: number; base_referencia: string; base_ativos: number; ritmo_mensal: number } | null;
  const atual = posicoes[posicoes.length - 1] ?? null;
  const ritmo = ritmoAtual(posicoes, mediaNovos - mediaSaidas);
  const alvo = meta?.alvo_ativos ?? 275000;
  const chegada = atual ? quandoAtinge(atual, alvo, ritmo.porMes) : null;
  const base: Posicao | null = meta ? { referencia: meta.base_referencia, ativos: meta.base_ativos } : null;
  const acompanhamento = base && meta ? mesesDaMeta(base, meta.ritmo_mensal, alvo, posicoes) : [];
  const chegadaPrevista = base && meta ? quandoAtinge(base, alvo, meta.ritmo_mensal) : null;
  const pctMeta = atual ? (atual.ativos / alvo) * 100 : 0;

  return (
    <>
      {atual ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Target className="size-4 text-primary" /> Meta: {n(alvo)} leads ativos
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador rotulo="Onde estamos" valor={n(atual.ativos)} detalhe={`ativos em ${dataBr(atual.referencia)} · ${um(pctMeta)}% da meta`} />
            <Indicador rotulo="Quanto falta" valor={n(Math.max(0, alvo - atual.ativos))} detalhe="leads ativos" />
            <Indicador
              rotulo="Ritmo de crescimento"
              valor={`${sinal(ritmo.porMes)}/mês`}
              detalhe={ritmo.origem === "real" ? `crescimento real desde ${dataBr(ritmo.desde!)}` : "estimativa: novos menos descadastros e spam"}
            />
            <Indicador
              rotulo="Previsão para atingir"
              valor={chegada === "atingido" ? "Atingida" : chegada ? rotulo(chegada.slice(0, 7)) : "Sem previsão"}
              detalhe={chegada === "atingido" ? undefined : chegada ? `por volta de ${dataBr(chegada)}` : "a base não está crescendo"}
              tom={chegada === "atingido" ? "bom" : chegada ? undefined : "atencao"}
            />
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-muted" role="meter" aria-label="Quanto da meta foi alcançado" aria-valuemin={0} aria-valuemax={alvo} aria-valuenow={Math.min(atual.ativos, alvo)}>
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, pctMeta)}%` }} />
          </div>
          {alvo > atual.limite_ativos ? (
            <p className="flex items-start gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              A meta passa a franquia do plano {atual.plano} ({n(atual.limite_ativos)} ativos) em {n(alvo - atual.limite_ativos)}. Para chegar lá é preciso ampliar o plano.
            </p>
          ) : null}
          {ritmo.origem === "estimativa" ? (
            <p className="text-xs text-muted-foreground">
              Estimativa: {n(mediaNovos)} novos leads por mês menos {n(mediaSaidas)} descadastros e spam. Tende a ser otimista, porque não conta quem deixa de ser ativo por outros motivos. Com uma segunda posição da base (25 dias
              ou mais depois), o painel passa a usar o crescimento real.
            </p>
          ) : null}

          {acompanhamento.length > 0 && meta ? (
            <div className="overflow-x-auto rounded-xl border bg-card p-4 shadow-sm">
              <h3 className="text-sm font-semibold">Acompanhamento mês a mês</h3>
              <p className="text-xs text-muted-foreground">
                Projeção de referência: {n(meta.base_ativos)} ativos em {dataBr(meta.base_referencia)}, mais {n(meta.ritmo_mensal)} por mês
                {chegadaPrevista && chegadaPrevista !== "atingido" ? `, com chegada em ${dataBr(chegadaPrevista)}` : ""}.
              </p>
              <table className="mt-2 w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-1.5 font-medium">Mês</th>
                    <th className="py-1.5 text-right font-medium">Previsto no fim do mês</th>
                    <th className="py-1.5 text-right font-medium">Realizado</th>
                    <th className="py-1.5 text-right font-medium">Contra o previsto</th>
                    <th className="py-1.5 text-right font-medium">% da meta</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {acompanhamento.map((l) => (
                    <tr key={l.mes} className={cn(l.mes === mesAtual && "bg-muted/40")}>
                      <td className="py-1.5">{rotulo(l.mes)}</td>
                      <td className="py-1.5 text-right tabular-nums">{n(l.previsto)}</td>
                      <td className="py-1.5 text-right tabular-nums">
                        {l.realizado ? n(l.realizado.ativos) : "—"}
                        {l.realizado ? <span className="ml-1 text-xs text-muted-foreground">em {dataBr(l.realizado.referencia).slice(0, 5)}</span> : null}
                      </td>
                      <td className="py-1.5 text-right text-xs tabular-nums">
                        {l.diferenca === null ? "—" : l.diferenca === 0 ? "no previsto" : <span className={l.diferenca > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>{`${sinal(l.diferenca)} (${l.diferenca > 0 ? "acima" : "abaixo"})`}</span>}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">{l.realizado ? `${um((l.realizado.ativos / alvo) * 100)}%` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <EditarMeta alvo={alvo} atual={{ referencia: atual.referencia, ativos: atual.ativos }} base={base} ritmoDaBase={meta?.ritmo_mensal ?? ritmo.porMes} ritmoAtual={ritmo.porMes} />
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-base font-semibold">{ano} mês a mês</h2>
        <BuscarAnoRD ano={ano} meses={meses.filter((m) => (m === mesAtual ? !hoje.endsWith("-01") : !api.get(m)?.completo)).map((m) => ({ valor: m, rotulo: rotulo(m) }))} />
        <div className="overflow-x-auto rounded-xl border bg-card p-4 shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-1.5 font-medium">Mês</th>
                <th className="py-1.5 text-right font-medium">Novos leads</th>
                <th className="py-1.5 text-right font-medium">Descadastros</th>
                <th className="py-1.5 text-right font-medium">Marcaram spam</th>
                <th className="py-1.5 text-right font-medium">Rejeitados</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {linhas.map((l) => (
                <tr key={l.mes}>
                  <td className="py-1.5">
                    {rotulo(l.mes)}
                    {l.saidas && !l.completo ? <span className="ml-1 text-xs text-muted-foreground">(parcial)</span> : null}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {l.novos === null ? "—" : n(l.novos)}
                    {l.peloFunil ? <span className="ml-1 text-xs text-muted-foreground">funil</span> : null}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{l.saidas ? n(l.saidas.descadastros) : "—"}</td>
                  <td className="py-1.5 text-right tabular-nums">{l.saidas ? n(l.saidas.spam) : "—"}</td>
                  <td className="py-1.5 text-right tabular-nums">{l.saidas ? n(l.saidas.rejeitados) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">
            Descadastros, spam e rejeitados são dos e-mails de campanha e de automação. “Parcial”: o mês ainda não foi buscado inteiro (ou não terminou).
          </p>
          {!daPlanilha && confere === "diverge" ? (
            <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
              O funil do RD conta diferente dos números informados:{" "}
              {Array.from(informados.keys())
                .filter((m) => funil.has(m) && m.startsWith(String(ano)))
                .sort()
                .map((m) => `${rotulo(m)}: funil ${n(funil.get(m)!)} × informado ${n(informados.get(m)!)}`)
                .join(" · ")}
              . Nesses meses vale o informado; nos demais, o funil.
            </p>
          ) : null}
        </div>
      </section>
    </>
  );
}
