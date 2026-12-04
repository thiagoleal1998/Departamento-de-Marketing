import { AlertTriangle, CheckCircle2, OctagonAlert, Users } from "lucide-react";
import { criarClienteServidor } from "@/lib/supabase/server";
import { hojeSP, dataBr } from "@/features/divulgacao/tipos";
import { cn, formatarDataHora } from "@/lib/utils";
import { GraficoColunas, Indicador } from "./graficos";
import { AtualizarAtivos, EditarBaseLeads, type PosicaoAtual } from "./base-leads-form";
import { diasEntre } from "./projecao";
import { AtualizarBase } from "./atualizar-base";
import { leadsDaPlanilha } from "./leads-planilha";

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

/**
 * Base de leads: tamanho da base, uso da franquia e entradas por mês. Os novos leads vêm da planilha (fonte oficial);
 * se ela não puder ser lida, aparecem os informados e o funil do RD, marcados.
 */
export async function BaseDeLeads() {
  const supabase = await criarClienteServidor();
  const ano = Number(hojeSP().slice(0, 4));
  const [mesesR, posicaoR, apiR, planilha] = await Promise.all([
    supabase.from("rd_leads_mensais").select("mes, novos").order("mes", { ascending: false }).limit(36),
    supabase.from("rd_base_posicoes").select("referencia, total, ativos, plano, limite_ativos").order("referencia", { ascending: false }).limit(1),
    supabase.from("rd_mensal_api").select("mes, funil_contatos").gte("mes", `${ano}-01-01`),
    leadsDaPlanilha(),
  ]);
  const dados = "dados" in planilha ? planilha.dados : null;

  if (mesesR.error || posicaoR.error) {
    return <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Base de leads: rode a migration 0100 no Supabase para ativar este bloco.</p>;
  }

  const meses = ((mesesR.data as { mes: string; novos: number }[] | null) ?? []).slice().reverse();
  const posicao = ((posicaoR.data as (PosicaoAtual & { referencia: string })[] | null) ?? [])[0] ?? null;
  // O ano inteiro, mês a mês: a planilha; sem ela, o informado pela liderança e, por último, o funil do RD.
  const hoje = hojeSP();
  const mesAtual = hoje.slice(0, 7);
  const informados = new Map(meses.map((m) => [m.mes.slice(0, 7), m.novos]));
  const funil = new Map(
    ((apiR.data as { mes: string; funil_contatos: number | null }[] | null) ?? []).filter((x) => x.funil_contatos !== null).map((x) => [x.mes.slice(0, 7), x.funil_contatos!])
  );
  const doAno = Array.from({ length: 12 }, (_, i) => {
    const mes = `${ano}-${String(i + 1).padStart(2, "0")}`;
    const daPlanilha = dados?.porAno[ano]?.[i] ?? null;
    const reserva = informados.get(mes) ?? funil.get(mes) ?? null;
    const futuro = mes > mesAtual;
    const novos = futuro ? null : dados ? daPlanilha : reserva;
    return { mes, novos, peloFunil: !dados && novos !== null && !informados.has(mes), emAndamento: mes === mesAtual };
  });
  const fechados = doAno.filter((m) => m.novos !== null && !m.emAndamento);
  const soma = fechados.reduce((t, m) => t + m.novos!, 0);
  const ultimos = fechados.slice(-3);
  const media = ultimos.length ? Math.round(ultimos.reduce((t, m) => t + m.novos!, 0) / ultimos.length) : 0;
  const anterior = dados?.porAno[ano - 1] ?? null;

  /** Variação sobre o mês anterior, quando os dois meses estão fechados e vêm da mesma fonte. */
  const variacao = (i: number) => {
    const atual = doAno[i];
    const antes = doAno[i - 1];
    if (!antes?.novos || atual.novos === null || atual.emAndamento || antes.peloFunil !== atual.peloFunil) return null;
    return ((atual.novos - antes.novos) / antes.novos) * 100;
  };

  // O total vem da planilha (lida agora); os ativos só o RD mostra, então são informados.
  const total = dados?.total ?? posicao?.total ?? 0;
  const idade = posicao ? Math.max(0, diasEntre(posicao.referencia, hoje)) : 0;
  const quandoAtivos = idade === 0 ? "hoje" : idade === 1 ? "ontem" : `há ${idade} dias`;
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
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Users className="size-4 text-primary" /> Tamanho da base e franquia
        </h2>
        <span className="ml-auto" />
        {posicao ? (
          <p className="text-xs text-muted-foreground">
            {dados ? "Total lido da planilha agora" : `Total informado em ${dataBr(posicao.referencia)}`} · ativos informados em {dataBr(posicao.referencia)}
          </p>
        ) : null}
        <AtualizarBase hoje={hoje} total={total} atual={posicao} />
      </header>

      {posicao ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Indicador rotulo="Total de leads na base" valor={n(total)} detalhe={`${n(Math.max(0, total - posicao.ativos))} não ativos`} />
            <Indicador rotulo="Leads ativos (RD Station)" valor={n(posicao.ativos)} detalhe={`${total ? `${um((posicao.ativos / total) * 100)}% da base · ` : ""}informado ${quandoAtivos}`} tom={idade > 1 ? "atencao" : undefined} />
            <Indicador rotulo={`Franquia do plano ${posicao.plano}`} valor={n(posicao.limite_ativos)} detalhe="leads ativos contemplados" />
            <Indicador
              rotulo={folga < 0 ? "Acima da franquia" : "Folga até o limite"}
              valor={n(Math.abs(folga))}
              detalhe="leads ativos"
              tom={uso >= 90 ? "atencao" : "bom"}
            />
          </div>

          <AtualizarAtivos hoje={hoje} total={total} atual={posicao} desatualizado={idade > 0} quando={quandoAtivos} />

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

      {"erro" in planilha ? (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">{planilha.erro} Enquanto isso, os meses abaixo usam os números informados e o funil do RD.</p>
      ) : (
        <p className="text-xs text-muted-foreground">Novos leads lidos da planilha em {formatarDataHora(planilha.lidaEm)}. Atualize a página para ler de novo.</p>
      )}

      <div className="grid gap-3 lg:grid-cols-[1fr_2fr]">
        <div className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
          <h3 className="text-sm font-semibold">Novos leads em {ano}</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-1.5 font-medium">Mês</th>
                <th className="py-1.5 text-right font-medium">Novos leads</th>
                <th className="py-1.5 text-right font-medium">Sobre o mês anterior</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {doAno.map((m, i) => {
                const v = variacao(i);
                return (
                  <tr key={m.mes}>
                    <td className="py-1.5">
                      {rotuloMes(m.mes)}
                      {m.emAndamento ? <span className="ml-1 text-xs text-muted-foreground">(em andamento)</span> : null}
                    </td>
                    <td className="py-1.5 text-right font-medium tabular-nums">
                      {m.novos === null ? "—" : n(m.novos)}
                      {m.peloFunil ? <span className="ml-1 text-xs font-normal text-muted-foreground">funil</span> : null}
                    </td>
                    <td className="py-1.5 text-right text-xs tabular-nums text-muted-foreground">{v === null ? "—" : `${v > 0 ? "+" : ""}${um(v)}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {fechados.length > 0 ? (
            <p className="text-xs text-muted-foreground">
              Soma: {n(soma)} em {fechados.length} {fechados.length === 1 ? "mês fechado" : "meses fechados"} · média de {n(Math.round(soma / fechados.length))} por mês.
            </p>
          ) : null}
        </div>
        <GraficoColunas
          titulo="Entrada de novos cadastros"
          descricao={anterior ? `${ano} comparado com ${ano - 1}, mês a mês.` : `${ano}, mês a mês. Mês sem coluna ainda não tem número.`}
          rotulos={doAno.map((m) => rotuloMes(m.mes).slice(0, 3))}
          series={[
            ...(anterior ? [{ nome: String(ano - 1), valores: anterior }] : []),
            { nome: String(ano), valores: doAno.map((m) => m.novos) },
          ]}
        />
      </div>

      {dados ? (
        <div className="space-y-2 overflow-x-auto rounded-xl border bg-card p-4 shadow-sm">
          <h3 className="text-sm font-semibold">Leads por mês e ano da primeira conversão</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="py-1.5 text-left font-medium">Mês</th>
                {dados.anos.map((a) => (
                  <th key={a} className="px-2 py-1.5 text-right font-medium">
                    {a}
                  </th>
                ))}
                <th className="px-2 py-1.5 text-right font-semibold text-foreground">Total geral</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {MESES.map((mes, i) => (
                <tr key={mes}>
                  <td className="py-1.5">{mes}</td>
                  {dados.anos.map((a) => (
                    <td key={a} className="px-2 py-1.5 text-right tabular-nums">
                      {dados.porAno[a][i] === null ? "—" : n(dados.porAno[a][i]!)}
                    </td>
                  ))}
                  <td className="px-2 py-1.5 text-right font-semibold tabular-nums">{n(dados.anos.reduce((s, a) => s + (dados.porAno[a][i] ?? 0), 0))}</td>
                </tr>
              ))}
              {dados.antesDe2018 ? (
                <tr>
                  <td className="py-1.5">Antes de 2018</td>
                  <td colSpan={dados.anos.length} />
                  <td className="px-2 py-1.5 text-right font-semibold tabular-nums">{n(dados.antesDe2018)}</td>
                </tr>
              ) : null}
              <tr className="font-semibold">
                <td className="py-1.5">Total</td>
                {dados.anos.map((a) => (
                  <td key={a} className="px-2 py-1.5 text-right tabular-nums">
                    {n(dados.porAno[a].reduce<number>((s, v) => s + (v ?? 0), 0))}
                  </td>
                ))}
                <td className="px-2 py-1.5 text-right tabular-nums">{n(dados.total)}</td>
              </tr>
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">
            Conta quem está na lista hoje: se contatos saem dela, meses antigos diminuem.
          </p>
        </div>
      ) : null}

      <EditarBaseLeads meses={mesesRecentes(hoje)} hoje={hoje} atual={posicao} comMeses={!dados} />
    </section>
  );
}
