"use client";

import { Select } from "@/components/ui/select";
import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, List, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useDialogo } from "@/components/shared/dialogo-provider";
import { excluirItemCalendario } from "./actions";
import { ItemCalendarioForm, RESPONSAVEIS_PADRAO, TIPOS, rotuloTipo } from "./item-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ehResponsavel } from "@/lib/responsaveis";
import Link from "@/components/shared/link";
import { categoriaPorValor } from "@/features/projetos/categorias";
import { PROJETO_STATUS_META } from "@/types";

export interface ItemCalendario {
  id: string;
  nome: string;
  data: string | null;
  status: string;
  tipo: string | null;
  canais: string[];
  responsaveis: string[];
  tipo_post: string | null;
  objetivo: string | null;
  publico: string[];
  tags: string | null;
  lembretes?: number[] | null;
  /** Quem criou o item (migration 0077). */
  criado_por?: string | null;
  /** Item vindo de um projeto (evento, famtour…): só abre o projeto, não edita aqui. */
  href?: string | null;
  /** Dia do meio de um período (corrida de vendas): aparece só como uma marca fina. */
  discreto?: boolean;
}

export interface ProjetoNoCalendario {
  id: string;
  nome: string;
  categoria: string;
  status: string;
  responsavel: string | null;
  inicio: string | null;
  fim: string | null;
}

/** Palavra que identifica o tipo de projeto no calendário (FAMTOUR, EVENTO…). */
const SELO_PROJETO: Record<string, string> = { Eventos: "EVENTO", Feira: "FEIRA", Famtour: "FAMTOUR", "Projetos de Marketing": "PROJETO", "VT's": "VT" };
export const seloDe = (tipo: string | null) => (tipo === "Corrida de vendas" ? "CORRIDA" : (tipo && SELO_PROJETO[tipo]) || "PROJETO");

const MAX_DIAS_PROJETO = 60;
const diasEntre = (ini: string, fim: string) => {
  const dias: string[] = [];
  const t0 = Date.parse(ini + "T00:00:00Z");
  const t1 = Date.parse(fim + "T00:00:00Z");
  for (let t = t0, n = 0; t <= t1 && n < MAX_DIAS_PROJETO; t += 86_400_000, n++) dias.push(new Date(t).toISOString().slice(0, 10));
  return dias;
};

/** Cada projeto com data vira um item em cada dia do período dele. */
export function itensDosProjetos(projetos: ProjetoNoCalendario[]): ItemCalendario[] {
  return projetos.flatMap((p) => {
    const ini = p.inicio ?? p.fim;
    const fim = p.fim ?? p.inicio;
    if (!ini || !fim || fim < ini) return ini ? [ini] .map((d) => ({ p, d })) : [];
    return diasEntre(ini, fim).map((d) => ({ p, d }));
  }).map(({ p, d }) => ({
    id: `proj:${p.id}:${d}`,
    nome: p.nome,
    data: d,
    status: PROJETO_STATUS_META[p.status as keyof typeof PROJETO_STATUS_META]?.label ?? p.status,
    tipo: categoriaPorValor(p.categoria)?.label ?? "Projeto",
    canais: [],
    responsaveis: p.responsavel ? [p.responsavel.split(" ")[0]] : [],
    tipo_post: null,
    objetivo: null,
    publico: [],
    tags: null,
    href: `/projetos/${p.id}`,
  }));
}

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const POR_CELULA = 3;

function corStatus(s: string): string {
  if (/postado|conclu|agendado/i.test(s)) return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
  if (/aprova|editando|gravando|andamento/i.test(s)) return "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300";
  return "bg-muted text-muted-foreground";
}

/** Cor de cada tipo: chip no calendário, ponto da legenda e borda do cartão. */
const TIPO_COR: Record<string, { chip: string; ponto: string; borda: string }> = {
  "Redes Sociais": { chip: "bg-purple-100 text-purple-900 dark:bg-purple-950 dark:text-purple-200", ponto: "bg-purple-500", borda: "border-l-purple-500" },
  "E-mail Marketing": { chip: "bg-pink-100 text-pink-900 dark:bg-pink-950 dark:text-pink-200", ponto: "bg-pink-500", borda: "border-l-pink-500" },
  Oferta: { chip: "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200", ponto: "bg-green-500", borda: "border-l-green-500" },
  Podcast: { chip: "bg-yellow-100 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-200", ponto: "bg-yellow-500", borda: "border-l-yellow-500" },
  Visita: { chip: "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200", ponto: "bg-orange-500", borda: "border-l-orange-500" },
  Eventos: { chip: "bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200", ponto: "bg-indigo-500", borda: "border-l-indigo-500" },
  Feira: { chip: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200", ponto: "bg-amber-500", borda: "border-l-amber-500" },
  Famtour: { chip: "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200", ponto: "bg-rose-500", borda: "border-l-rose-500" },
  "Projetos de Marketing": { chip: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200", ponto: "bg-violet-500", borda: "border-l-violet-500" },
  "VT's": { chip: "bg-fuchsia-100 text-fuchsia-900 dark:bg-fuchsia-950 dark:text-fuchsia-200", ponto: "bg-fuchsia-500", borda: "border-l-fuchsia-500" },
  ULV: { chip: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200", ponto: "bg-sky-500", borda: "border-l-sky-500" },
  "Treinamento Agentes": { chip: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200", ponto: "bg-teal-500", borda: "border-l-teal-500" },
  "Corrida de vendas": { chip: "bg-lime-100 text-lime-900 dark:bg-lime-950 dark:text-lime-200", ponto: "bg-lime-600", borda: "border-l-lime-600" },
  "Gravação": { chip: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200", ponto: "bg-red-500", borda: "border-l-red-500" },
};
const COR_PADRAO = { chip: "bg-muted text-foreground", ponto: "bg-muted-foreground/60", borda: "border-l-muted-foreground/40" };
export const corTipo = (t: string | null) => (t && TIPO_COR[t]) || COR_PADRAO;
export const concluido = (s: string) => /postado|conclu/i.test(s);
/** Tipos que mostram uma etiqueta escrita junto do nome (a cor sozinha não identificava o treinamento). */
export const etiquetaDe = (t: string | null) => (t === "Treinamento Agentes" ? t : null);

/** Dias do meio de uma corrida: uma linha fina por corrida, com o nome ao passar o mouse. */
export function MarcasDiscretas({ itens }: { itens: ItemCalendario[] }) {
  if (itens.length === 0) return null;
  return (
    <span className="flex flex-col gap-0.5 pt-0.5">
      {itens.map((i) => (
        <Link key={i.id} href={i.href ?? "/operacional/calendario"} title={`Corrida de vendas em andamento: ${i.nome}`} aria-label={`Corrida de vendas em andamento: ${i.nome}`} className="block py-px">
          <span className={cn("block h-1 rounded-full opacity-40", corTipo(i.tipo).ponto)} />
        </Link>
      ))}
    </span>
  );
}

const iso = (a: number, m: number, d: number) => new Date(Date.UTC(a, m, d)).toISOString().slice(0, 10);
const hojeSP = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

const diaExtenso = (data: string) => {
  const [a, m, d] = data.split("-").map(Number);
  const t = new Date(Date.UTC(a, m - 1, d)).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Calendário geral: grade mensal (ou lista) com os conteúdos e eventos do time, com filtros. */
export function ListaCalendario({ itens: itensDoCalendario, projetos = [], extras, usuarioId, usuarioNome, lideranca = false }: { itens: ItemCalendario[]; projetos?: ProjetoNoCalendario[]; extras?: ItemCalendario[]; usuarioId: string; usuarioNome: string; lideranca?: boolean }) {
  // Itens do calendário + projetos (eventos, famtours, feiras, VTs…) com data.
  const itens = useMemo(() => [...itensDoCalendario, ...itensDosProjetos(projetos), ...(extras ?? [])], [itensDoCalendario, projetos, extras]);
  // Gerente e líder excluem qualquer item; o colaborador, o que ele criou. Itens antigos não guardam o autor:
  // para esses vale quem está entre os responsáveis.
  const podeExcluirItem = (i: ItemCalendario) => !i.href && (lideranca || i.criado_por === usuarioId || (!i.criado_por && ehResponsavel(usuarioNome, i.responsaveis)));
  const { confirmar, avisar } = useDialogo();
  const hoje = hojeSP();
  const [formulario, setFormulario] = useState<{ item?: ItemCalendario; data: string } | null>(null);
  const [diaAberto, setDiaAberto] = useState<string | null>(null);
  const [visao, setVisao] = useState<"mes" | "lista">("mes");
  const [cursor, setCursor] = useState(() => ({ a: Number(hoje.slice(0, 4)), m: Number(hoje.slice(5, 7)) - 1 }));
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState("");
  const [resp, setResp] = useState("");
  const [status, setStatus] = useState("");

  // Todos os tipos possíveis aparecem no filtro e na legenda, mesmo sem itens ainda.
  const tipos = useMemo(() => Array.from(new Set([...TIPOS, ...itens.map((i) => i.tipo).filter((x): x is string => !!x)])).sort((a, b) => a.localeCompare(b, "pt-BR")), [itens]);
  const resps = useMemo(() => Array.from(new Set([...RESPONSAVEIS_PADRAO, ...itens.flatMap((i) => i.responsaveis)])).sort((a, b) => a.localeCompare(b, "pt-BR")), [itens]);
  const statuses = useMemo(() => Array.from(new Set(itens.map((i) => i.status))).sort(), [itens]);

  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return itens.filter(
      (i) => (!tipo || i.tipo === tipo) && (!resp || i.responsaveis.includes(resp)) && (!status || i.status === status) && (!t || i.nome.toLowerCase().includes(t))
    );
  }, [itens, busca, tipo, resp, status]);

  const porData = useMemo(() => {
    const mapa = new Map<string, ItemCalendario[]>();
    for (const i of visiveis) if (i.data) mapa.set(i.data, [...(mapa.get(i.data) ?? []), i]);
    return mapa;
  }, [visiveis]);
  const semData = useMemo(() => visiveis.filter((i) => !i.data), [visiveis]);

  const prefixoMes = `${cursor.a}-${String(cursor.m + 1).padStart(2, "0")}`;
  const noMes = useMemo(() => visiveis.filter((i) => !i.discreto && i.data?.startsWith(prefixoMes)).length, [visiveis, prefixoMes]);

  // 6 semanas a partir do domingo anterior (ou do próprio dia 1º).
  const celulas = useMemo(() => {
    const inicio = new Date(Date.UTC(cursor.a, cursor.m, 1)).getUTCDay();
    return Array.from({ length: 42 }, (_, n) => {
      const data = iso(cursor.a, cursor.m, 1 - inicio + n);
      return { data, dia: Number(data.slice(8)), doMes: data.startsWith(prefixoMes) };
    });
  }, [cursor, prefixoMes]);
  const semanas = celulas.slice(35).every((c) => !c.doMes) ? 5 : 6;

  const diasDaLista = useMemo(() => [...porData.keys()].filter((d) => d.startsWith(prefixoMes) && porData.get(d)!.some((i) => !i.discreto)).sort(), [porData, prefixoMes]);

  function mover(delta: number) {
    setCursor((c) => {
      const d = new Date(Date.UTC(c.a, c.m + delta, 1));
      return { a: d.getUTCFullYear(), m: d.getUTCMonth() };
    });
  }

  /** Pede confirmação e exclui; devolve true se o item foi excluído. */
  async function excluir(i: ItemCalendario): Promise<boolean> {
    const ok = await confirmar({ titulo: "Excluir este item?", descricao: i.nome, confirmar: "Excluir", perigo: true });
    if (!ok) return false;
    const r = await excluirItemCalendario(i.id);
    if (r.erro) {
      void avisar(r.erro, "Não foi possível excluir");
      return false;
    }
    return true;
  }

  const sel = "h-9 rounded-md border bg-background px-2 text-sm";

  const cartao = (i: ItemCalendario) => (
    <li key={i.id} className={cn("space-y-1.5 rounded-lg border border-l-4 bg-card p-3", corTipo(i.tipo).borda)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-snug">
          {i.href ? <span className={cn("mr-1.5 inline-block rounded px-1.5 py-0.5 align-middle text-[10px] font-extrabold tracking-wider text-white", corTipo(i.tipo).ponto)}>{seloDe(i.tipo)}</span> : null}
          {etiquetaDe(i.tipo) ? <span className={cn("mr-1.5 inline-block rounded px-1.5 py-0.5 align-middle text-[10px] font-extrabold uppercase tracking-wider", corTipo(i.tipo).chip)}>{etiquetaDe(i.tipo)}</span> : null}
          {i.nome}
        </p>
        <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium", corStatus(i.status))}>{i.status}</span>
      </div>
      <div className="flex justify-end gap-1">
        {i.href ? (
          <Button asChild variant="outline" size="sm" className="h-7 text-xs">
            <Link href={i.href}>{i.tipo === "Corrida de vendas" ? "Abrir corrida" : "Abrir projeto"}</Link>
          </Button>
        ) : (
          <Button variant="ghost" size="icon" className="size-7" aria-label={`Editar ${i.nome}`} onClick={() => setFormulario({ item: i, data: i.data ?? hoje })}>
            <Pencil className="size-3.5" />
          </Button>
        )}
        {podeExcluirItem(i) ? (
          <Button variant="ghost" size="icon" className="size-7" aria-label={`Excluir ${i.nome}`} onClick={() => void excluir(i)}>
            <Trash2 className="size-3.5" />
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">{[i.tipo ? rotuloTipo(i.tipo) : null, i.tipo_post, i.canais.join(", "), i.publico.join("/"), i.objetivo].filter(Boolean).join(" · ") || "—"}</p>
      {i.responsaveis.length > 0 ? <p className="text-xs">Responsável: {i.responsaveis.join(", ")}</p> : null}
    </li>
  );

  return (
    <div className="space-y-4">
      {/* Navegação do mês e ações */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" className="size-9" aria-label="Mês anterior" onClick={() => mover(-1)}>
          <ChevronLeft className="size-4" />
        </Button>
        <h2 className="min-w-44 text-center text-lg font-semibold">
          {MESES[cursor.m]} de {cursor.a}
        </h2>
        <Button variant="outline" size="icon" className="size-9" aria-label="Próximo mês" onClick={() => mover(1)}>
          <ChevronRight className="size-4" />
        </Button>
        <Button variant="outline" size="sm" className="h-9" onClick={() => setCursor({ a: Number(hoje.slice(0, 4)), m: Number(hoje.slice(5, 7)) - 1 })}>
          Hoje
        </Button>
        <span className="text-xs text-muted-foreground">{noMes} no mês</span>

        <div className="ml-auto flex items-center gap-2">
          <div className="flex rounded-md border p-0.5">
            <Button variant={visao === "mes" ? "secondary" : "ghost"} size="sm" className="h-8 gap-1.5" onClick={() => setVisao("mes")}>
              <CalendarDays className="size-4" /> Mês
            </Button>
            <Button variant={visao === "lista" ? "secondary" : "ghost"} size="sm" className="h-8 gap-1.5" onClick={() => setVisao("lista")}>
              <List className="size-4" /> Lista
            </Button>
          </div>
          <Button onClick={() => setFormulario({ data: hoje })}>
            <Plus className="size-4" /> Novo item
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar no calendário…" aria-label="Buscar" className="h-9 w-64 pl-8" />
        </div>
        <Select value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo" className={sel}>
          <option value="">Todos os tipos</option>
          {tipos.map((t) => (
            <option key={t} value={t}>
              {rotuloTipo(t)}
            </option>
          ))}
        </Select>
        <Select value={resp} onChange={(e) => setResp(e.target.value)} aria-label="Responsável" className={sel}>
          <option value="">Todos os responsáveis</option>
          {resps.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className={sel}>
          <option value="">Todos os status</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <ul className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {tipos.map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-full", corTipo(t).ponto)} /> {rotuloTipo(t)}
            </li>
          ))}
        </ul>
      </div>

      {visao === "mes" ? (
        <div className="overflow-x-auto">
          <div className="min-w-[760px] overflow-hidden rounded-xl border bg-card">
            <div className="grid grid-cols-7 border-b bg-muted/40 text-xs font-semibold uppercase text-muted-foreground">
              {DIAS.map((d) => (
                <div key={d} className="px-2 py-2 text-center">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {celulas.slice(0, semanas * 7).map((c, n) => {
                const doDia = porData.get(c.data) ?? [];
                const lista = doDia.filter((i) => !i.discreto);
                const ehHoje = c.data === hoje;
                return (
                  <div
                    key={c.data}
                    className={cn(
                      "group min-h-28 space-y-1 border-b border-r p-1.5",
                      n % 7 === 6 && "border-r-0",
                      n >= (semanas - 1) * 7 && "border-b-0",
                      !c.doMes && "bg-muted/30",
                      n % 7 === 0 || n % 7 === 6 ? "bg-muted/20" : ""
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setDiaAberto(c.data)}
                        aria-label={`Abrir ${diaExtenso(c.data)}`}
                        className={cn(
                          "grid size-6 place-items-center rounded-full text-xs font-medium transition-colors hover:bg-accent",
                          !c.doMes && "text-muted-foreground/60",
                          ehHoje && "bg-primary text-primary-foreground hover:bg-primary"
                        )}
                      >
                        {c.dia}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormulario({ data: c.data })}
                        aria-label={`Novo item em ${diaExtenso(c.data)}`}
                        className="grid size-5 place-items-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-accent group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                    {lista.slice(0, POR_CELULA).map((i) =>
                      i.href ? (
                        <Link
                          key={i.id}
                          href={i.href}
                          title={`${i.nome} · ${i.tipo} · ${i.status}`}
                          className={cn("flex w-full items-center gap-1 truncate rounded px-1.5 py-0.5 text-left text-[11px] font-semibold text-white shadow-sm transition-opacity hover:opacity-85", corTipo(i.tipo).ponto, concluido(i.status) && "opacity-60")}
                        >
                          <span className="shrink-0 rounded-sm bg-black/25 px-1 text-[9px] font-extrabold tracking-wider">{seloDe(i.tipo)}</span>
                          <span className="truncate">{i.nome}</span>
                        </Link>
                      ) : (
                        <button
                          key={i.id}
                          type="button"
                          onClick={() => setFormulario({ item: i, data: c.data })}
                          title={`${i.nome} · ${i.status}`}
                          className={cn("block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-medium transition-opacity hover:opacity-80", corTipo(i.tipo).chip, concluido(i.status) && "opacity-60")}
                        >
                          {etiquetaDe(i.tipo) ? <span className="block truncate text-[9px] font-extrabold uppercase tracking-wide opacity-75">{etiquetaDe(i.tipo)}</span> : null}
                          {i.nome}
                        </button>
                      )
                    )}
                    {lista.length > POR_CELULA ? (
                      <button type="button" onClick={() => setDiaAberto(c.data)} className="w-full rounded px-1.5 text-left text-[11px] font-medium text-muted-foreground hover:text-foreground">
                        +{lista.length - POR_CELULA} mais
                      </button>
                    ) : null}
                    <MarcasDiscretas itens={doDia.filter((i) => i.discreto)} />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : diasDaLista.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Nada neste mês.</p>
      ) : (
        diasDaLista.map((d) => (
          <section key={d} className="space-y-2">
            <h3 className="text-sm font-semibold text-muted-foreground">{diaExtenso(d)}</h3>
            <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{(porData.get(d) ?? []).filter((i) => !i.discreto).map(cartao)}</ul>
          </section>
        ))
      )}

      {semData.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-muted-foreground">Sem data definida ({semData.length})</h3>
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{semData.map(cartao)}</ul>
        </section>
      ) : null}

      {/* Dia aberto: todos os itens do dia */}
      {diaAberto ? (
        <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:p-8" onMouseDown={(e) => e.target === e.currentTarget && setDiaAberto(null)}>
          <div role="dialog" aria-modal="true" aria-label={diaExtenso(diaAberto)} className="w-full max-w-xl space-y-4 rounded-xl border bg-card p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{diaExtenso(diaAberto)}</h2>
                <p className="text-sm text-muted-foreground">{(porData.get(diaAberto) ?? []).length} item(ns)</p>
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label="Fechar" onClick={() => setDiaAberto(null)}>
                <X className="size-5" />
              </Button>
            </div>
            {(porData.get(diaAberto) ?? []).length === 0 ? (
              <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">Nada programado para este dia.</p>
            ) : (
              <ul className="space-y-2">{(porData.get(diaAberto) ?? []).map(cartao)}</ul>
            )}
            <Button
              onClick={() => {
                setFormulario({ data: diaAberto });
                setDiaAberto(null);
              }}
            >
              <Plus className="size-4" /> Novo item neste dia
            </Button>
          </div>
        </div>
      ) : null}

      {formulario !== null ? (
        <ItemCalendarioForm
          item={formulario.item}
          responsaveisConhecidos={resps}
          dataPadrao={formulario.data}
          aoFechar={() => setFormulario(null)}
          aoExcluir={
            formulario.item && podeExcluirItem(formulario.item)
              ? async () => {
                  if (await excluir(formulario.item!)) setFormulario(null);
                }
              : undefined
          }
        />
      ) : null}
    </div>
  );
}
