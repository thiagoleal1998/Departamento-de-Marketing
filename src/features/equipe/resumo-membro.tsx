import Link from "@/components/shared/link";
import { ArrowRight, Brain, CheckCircle2, Clock, ListChecks, Route } from "lucide-react";
import { Indicador } from "@/features/relatorios/graficos";
import { FATOR_META, type PerfilComportamental } from "@/features/perfis/tipos";
import { rotuloMotivo } from "@/features/operacional/historico-tipos";
import { dataBr } from "@/features/divulgacao/tipos";
import { cn } from "@/lib/utils";
import { CONDUCAO, LIMITES, recomendar, type ResumoTarefas } from "./analise";
import { saldo, type Ponto } from "./ponto";

const Bloco = ({ titulo, icone: Icone, children }: { titulo: string; icone: typeof Brain; children: React.ReactNode }) => (
  <section className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
    <h3 className="flex items-center gap-2 text-sm font-semibold">
      <Icone className="size-4 text-primary" /> {titulo}
    </h3>
    {children}
  </section>
);

const Lista = ({ titulo, itens }: { titulo: string; itens: string[] | undefined }) =>
  itens?.length ? (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{titulo}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
        {itens.slice(0, 3).map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  ) : null;

const COR_TEMA = {
  Entregas: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200",
  Ponto: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  Reconhecer: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
} as const;

const periodo = (p: Ponto) => `${dataBr(p.inicio).slice(0, 5)} a ${dataBr(p.fim)}`;

/** Visão geral do membro: o que faz, como se comporta, ponto e como proceder. */
export function ResumoDoMembro({
  nome,
  tarefas,
  adiamentos,
  disc,
  ponto,
}: {
  nome: string;
  tarefas: ResumoTarefas;
  /** [motivo, quantidade] das mudanças de prazo nas tarefas da pessoa. */
  adiamentos: [string, number][];
  disc: PerfilComportamental | null;
  /** Em ordem cronológica. */
  ponto: Ponto[];
}) {
  const primeiro = nome.split(" ")[0];
  const ultimo = ponto[ponto.length - 1];
  const recomendacoes = recomendar(tarefas, ponto);
  const melhorar = recomendacoes.filter((r) => r.tema !== "Reconhecer");
  const reconhecer = recomendacoes.filter((r) => r.tema === "Reconhecer");
  const fator = disc ? FATOR_META[disc.perfil_primario] : null;
  const segundo = disc?.perfil_secundario ? FATOR_META[disc.perfil_secundario] : null;

  return (
    <div className="space-y-4">
      <Bloco titulo="Atividades" icone={ListChecks}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Indicador rotulo="Tarefas abertas" valor={String(tarefas.abertas)} detalhe={`${tarefas.aguardandoAprovacao} em aprovação · ${tarefas.emAlteracao} em alterações`} />
          <Indicador rotulo="Atrasadas" valor={String(tarefas.atrasadas.length)} tom={tarefas.atrasadas.length ? "atencao" : "bom"} />
          <Indicador rotulo="Criadas nos últimos 90 dias" valor={String(tarefas.recentes)} />
          <Indicador rotulo="Concluídas (todo o histórico)" valor={String(tarefas.concluidas)} detalhe={tarefas.paradas ? `${tarefas.paradas} suspensas ou canceladas` : undefined} />
        </div>
        <div className="grid gap-4 text-sm md:grid-cols-3">
          {(
            [
              ["Principais assuntos (90 dias)", tarefas.principaisAssuntos],
              ["Quem mais pede (90 dias)", tarefas.principaisSolicitantes],
              ["Motivos de mudança de prazo", adiamentos.map(([m, q]) => [rotuloMotivo(m) ?? m, q] as [string, number])],
            ] as [string, [string, number][]][]
          ).map(([titulo, itens]) => (
            <div key={titulo}>
              <p className="text-xs font-semibold text-muted-foreground">{titulo}</p>
              {itens.length ? (
                <ul className="mt-1 space-y-0.5">
                  {itens.map(([r, q]) => (
                    <li key={r} className="flex justify-between gap-3">
                      <span className="min-w-0 truncate" title={r}>
                        {r}
                      </span>
                      <span className="tabular-nums text-muted-foreground">{q}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-muted-foreground">Sem registros.</p>
              )}
            </div>
          ))}
        </div>
        {tarefas.atrasadas.length > 0 ? (
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Atrasadas há mais tempo</p>
            <ul className="mt-1 space-y-0.5 text-sm">
              {tarefas.atrasadas.slice(0, 5).map((t) => (
                <li key={t.id}>
                  <Link href={`/operacional?tarefa=${t.id}`} className="hover:underline">
                    {t.titulo}
                  </Link>
                  <span className="ml-2 text-xs text-muted-foreground">prazo {dataBr(t.prazo!)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Bloco>

      <div className="grid gap-4 lg:grid-cols-2">
        <Bloco titulo="Comportamento" icone={Brain}>
          {disc && fator ? (
            <>
              <p className="text-sm">
                Dominante <span className={cn("font-semibold", fator.texto)}>{fator.nome} ({disc.perfil_primario})</span>
                {segundo ? (
                  <>
                    {" "}
                    · secundário <span className={cn("font-semibold", segundo.texto)}>{segundo.nome} ({disc.perfil_secundario})</span>
                  </>
                ) : null}
              </p>
              <p className="text-sm text-muted-foreground">{fator.descricao}</p>
              <Lista titulo="Pontos fortes" itens={disc.dados?.pontos_fortes} />
              <Lista titulo="Desafios" itens={disc.dados?.desafios} />
              <Lista titulo="O que motiva" itens={disc.dados?.motivadores} />
              <Link href="?aba=perfil" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                Ver o perfil completo <ArrowRight className="size-3" />
              </Link>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Sem perfil comportamental disponível para {primeiro}.</p>
          )}
        </Bloco>

        <Bloco titulo="Indicadores de ponto" icone={Clock}>
          {ultimo ? (
            <>
              <p className="text-xs text-muted-foreground">Período mais recente: {periodo(ultimo)}</p>
              <ul className="divide-y text-sm">
                {(
                  [
                    ["Banco de horas", saldo(ultimo.saldo_minutos)],
                    ["Dias com atraso", ultimo.jornada_flexivel ? "Jornada flexível" : `${ultimo.dias_atraso ?? "—"} (${Number(ultimo.pct_atraso ?? 0).toLocaleString("pt-BR")}%)`],
                    ["Marcações ausentes", String(ultimo.marcacoes_ausentes)],
                    ["Almoço fora da janela", `${ultimo.almoco_fora} (${Number(ultimo.pct_almoco_fora).toLocaleString("pt-BR")}%)`],
                    ["Almoço acima de 1h", String(ultimo.almoco_acima)],
                    ["Faltas", String(ultimo.faltas)],
                  ] as [string, string][]
                ).map(([r, v]) => (
                  <li key={r} className="flex justify-between gap-3 py-1">
                    <span>{r}</span>
                    <span className="font-medium tabular-nums">{v}</span>
                  </li>
                ))}
              </ul>
              <Link href="?aba=ponto" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                Comparar os períodos <ArrowRight className="size-3" />
              </Link>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Sem indicadores de ponto disponíveis para {primeiro}.</p>
          )}
        </Bloco>
      </div>

      <Bloco titulo="Melhorias e como proceder" icone={Route}>
        {melhorar.length > 0 ? (
          <ul className="space-y-2">
            {melhorar.map((r) => (
              <li key={r.situacao} className="rounded-lg border p-3">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", COR_TEMA[r.tema])}>{r.tema}</span>
                  {r.situacao}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{r.comoProceder}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhum ponto de atenção nos dados disponíveis.</p>
        )}

        {reconhecer.length > 0 ? (
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" /> O que reconhecer
            </p>
            <ul className="list-disc space-y-0.5 pl-5 text-sm">
              {reconhecer.map((r) => (
                <li key={r.situacao}>
                  {r.situacao} <span className="text-muted-foreground">{r.comoProceder}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="rounded-lg border bg-muted/30 p-3 text-sm">
          <p className="font-medium">Como conduzir a conversa com {primeiro}</p>
          <p className="mt-1 text-muted-foreground">
            {disc ? CONDUCAO[disc.perfil_primario] : "Comece ouvindo, reconheça o que vai bem, trate um ou dois pontos por vez e combine como e quando revisar."}
          </p>
          {disc?.dados?.recomendacoes?.length ? <div className="mt-2"><Lista titulo="Recomendações do relatório DISC" itens={disc.dados.recomendacoes} /></div> : null}
          <p className="mt-2 text-muted-foreground">Sugestão de roteiro: 1) reconhecer; 2) apresentar os fatos; 3) ouvir; 4) combinar ações e prazo; 5) marcar a revisão.</p>
          <Link href="/desenvolvimento" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            Registrar feedback, 1:1 ou plano de ação <ArrowRight className="size-3" />
          </Link>
        </div>

        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer select-none hover:text-foreground">Como esta análise é feita</summary>
          <p className="mt-2">
            São regras fixas sobre os dados do painel, sem inteligência artificial. Entregas: tarefas em que a pessoa é responsável ou colaboradora; atrasada = aberta com prazo anterior a hoje. Alertas de ponto, pelo período mais recente:
            atraso a partir de {LIMITES.atraso}% dos dias, esquecimento a partir de {LIMITES.esquecimento}%, almoço fora da janela a partir de {LIMITES.foraDaJanela}%, almoço longo a partir de {LIMITES.almocoLongo}%, banco abaixo de −4h ou acima
            de +16h. Atestados não geram alerta. O painel não guarda a data de conclusão das tarefas, então não mede entrega no prazo. Use como apoio à conversa, não como avaliação pronta.
          </p>
        </details>
      </Bloco>
    </div>
  );
}
