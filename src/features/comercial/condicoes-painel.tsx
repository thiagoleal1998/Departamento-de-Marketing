"use client";

import { useState } from "react";
import { ExternalLink, Search, Trophy } from "lucide-react";
import { situacaoCondicao, type GrupoCondicao, type ItemCondicao, type SituacaoCondicao } from "./condicoes-leitura";
import { situacaoCorrida, type SituacaoCorrida } from "./corridas";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const SELO: Record<SituacaoCondicao, string> = {
  ativa: "bg-emerald-500/15 text-emerald-700 ring-emerald-500/40 dark:text-emerald-300",
  programada: "bg-sky-500/15 text-sky-700 ring-sky-500/40 dark:text-sky-300",
  finalizada: "bg-red-500/15 text-red-700 ring-red-500/40 dark:text-red-300",
  outra: "bg-muted text-muted-foreground ring-border",
};

const norma = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

const CORRIDA: Record<SituacaoCorrida, { rotulo: string; chip: string; selo: string; borda: string }> = {
  ativa: { rotulo: "Ativa", chip: "Ativas", selo: "bg-emerald-600 text-white", borda: "border-emerald-500 ring-1 ring-emerald-500/40" },
  programada: { rotulo: "Ainda vai começar", chip: "Programadas", selo: "bg-sky-600 text-white", borda: "border-sky-400" },
  sem_periodo: { rotulo: "Sem período definido", chip: "Sem período", selo: "bg-muted text-muted-foreground", borda: "" },
  encerrada: { rotulo: "Encerrada", chip: "Encerradas", selo: "bg-slate-500 text-white", borda: "bg-muted/40" },
};
const ORDEM_CORRIDA: SituacaoCorrida[] = ["ativa", "programada", "sem_periodo", "encerrada"];

function CardCondicao({ item, corrida }: { item: ItemCondicao; corrida: SituacaoCorrida | null }) {
  const situacao = item.status ? situacaoCondicao(item.status) : null;
  return (
    <article className={cn("flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm", situacao === "finalizada" && "opacity-70", corrida && CORRIDA[corrida].borda)}>
      <div className="space-y-1.5">
        {corrida ? <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide", CORRIDA[corrida].selo)}>{CORRIDA[corrida].rotulo}</span> : null}
        <h3 className="break-words text-base font-semibold leading-tight">{item.nome}</h3>
        {situacao ? <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset", SELO[situacao])}>{item.status}</span> : null}
      </div>
      {item.campos.map((c, i) =>
        c.rotulo === "Vencedor" ? (
          <p key={i} className="flex items-start gap-2 rounded-lg bg-amber-100 px-3 py-2 text-sm font-medium text-amber-950">
            <Trophy className="mt-0.5 size-4 shrink-0" />
            <span className="whitespace-pre-line break-words">Vencedor: {c.valor}</span>
          </p>
        ) : (
          <div key={i} className="space-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{c.rotulo}</p>
            <p className="whitespace-pre-line break-words text-sm">{c.valor}</p>
          </div>
        )
      )}
    </article>
  );
}

/** Abas "Corrida de vendas" e "Condições exclusivas": cartões por grupo da planilha, com busca. */
export function CondicoesPainel({ grupos, url, lidoEm, vazio, hoje }: { grupos: GrupoCondicao[]; url: string | null; lidoEm: string; vazio: string; hoje?: string }) {
  // Com "hoje" (aba de corridas), cada item é classificado pelo período de vendas.
  const [filtro, setFiltro] = useState<SituacaoCorrida | "todas">("todas");
  const corridaDe = (i: ItemCondicao) => (hoje ? situacaoCorrida(i.campos, hoje) : null);
  const ordem = (i: ItemCondicao) => {
    const c = corridaDe(i);
    return c ? ORDEM_CORRIDA.indexOf(c) : Number(situacaoCondicao(i.status) === "finalizada");
  };
  const todosItens = grupos.flatMap((g) => g.itens);
  const [busca, setBusca] = useState("");
  const [grupo, setGrupo] = useState("todos");
  const comItens = grupos.filter((g) => g.itens.length > 0);
  const termo = norma(busca.trim());
  const visiveis = comItens
    .filter((g) => grupo === "todos" || g.nome === grupo)
    .map((g) => ({
      ...g,
      itens: g.itens
        .filter((i) => !termo || norma([i.nome, i.status, ...i.campos.map((c) => c.valor)].join(" ")).includes(termo))
        .filter((i) => !hoje || filtro === "todas" || corridaDe(i) === filtro)
        // Ativas primeiro; encerradas e finalizadas no fim.
        .sort((a, b) => ordem(a) - ordem(b)),
    }))
    .filter((g) => g.itens.length > 0);

  const chip = (ativo: boolean) =>
    cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors", ativo ? "border-primary bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>
          Lido da planilha em <strong className="text-foreground">{lidoEm}</strong> · atualiza a cada 10 minutos
        </span>
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            <ExternalLink className="size-4" /> Abrir planilha
          </a>
        ) : null}
      </div>

      {comItens.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setGrupo("todos")} className={chip(grupo === "todos")}>
            Todos
          </button>
          {comItens.map((g) => (
            <button key={g.nome} type="button" onClick={() => setGrupo(g.nome)} className={chip(grupo === g.nome)}>
              {g.nome} <span className="text-muted-foreground">{g.itens.length}</span>
            </button>
          ))}
        </div>
      ) : null}

      {hoje && todosItens.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setFiltro("todas")} className={chip(filtro === "todas")}>
            Todas <span className="text-muted-foreground">{todosItens.length}</span>
          </button>
          {ORDEM_CORRIDA.map((s) => {
            const n = todosItens.filter((i) => corridaDe(i) === s).length;
            // Ativas e encerradas aparecem sempre, mesmo zeradas.
            return n > 0 || s === "ativa" || s === "encerrada" ? (
              <button key={s} type="button" onClick={() => setFiltro(s)} className={chip(filtro === s)}>
                <span className={cn("size-2 rounded-full", s === "sem_periodo" ? "bg-muted-foreground/50" : CORRIDA[s].selo)} />
                {CORRIDA[s].chip} <span className="text-muted-foreground">{n}</span>
              </button>
            ) : null;
          })}
        </div>
      ) : null}

      {comItens.length > 0 ? (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar hotel, condição, prêmio…" className="h-9 pl-8" aria-label="Buscar" />
        </div>
      ) : null}

      {visiveis.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{comItens.length === 0 ? vazio : "Nada encontrado."}</p>
      ) : (
        visiveis.map((g) => (
          <section key={g.nome} className="space-y-3">
            {comItens.length > 1 ? <h2 className="text-lg font-semibold">{g.nome}</h2> : null}
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {g.itens.map((i, k) => (
                <CardCondicao key={`${i.nome}-${k}`} item={i} corrida={corridaDe(i)} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
