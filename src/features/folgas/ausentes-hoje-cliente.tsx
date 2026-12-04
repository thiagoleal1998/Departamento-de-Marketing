"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarOff, ChevronDown, TreePalm } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export interface MotivoAusencia {
  tipo: "ferias" | "folga";
  periodo: string;
  volta: string | null;
}

export interface Ausente {
  id: string;
  nome: string;
  avatar_url: string | null;
  motivos: MotivoAusencia[];
}

const VISUAL = {
  ferias: { rotulo: "Férias", frase: "de férias", icone: TreePalm, cor: "text-sky-600 dark:text-sky-400", selo: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200" },
  folga: { rotulo: "Folga", frase: "de folga", icone: CalendarOff, cor: "text-amber-600 dark:text-amber-400", selo: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" },
} as const;

const TIPOS = ["ferias", "folga"] as const;

/** Selo "quem está ausente hoje": contagem por motivo e fotos; o clique abre os nomes, períodos e retornos. */
export function AusentesHojeCliente({ ausentes }: { ausentes: Ausente[] }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  const contagem = TIPOS.map((tipo) => ({ tipo, total: ausentes.filter((a) => a.motivos.some((m) => m.tipo === tipo)).length })).filter((c) => c.total > 0);
  const resumo = contagem.map((c) => `${c.total} ${VISUAL[c.tipo].frase}`).join(" e ");

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-label={`Ausentes hoje: ${resumo}`}
        className="flex h-9 items-center gap-2 whitespace-nowrap rounded-full border bg-card px-3 text-sm shadow-sm transition-colors hover:bg-accent/50"
      >
        {contagem.map(({ tipo, total }) => {
          const { icone: Icone, frase, cor } = VISUAL[tipo];
          return (
            <span key={tipo} className="flex items-center gap-1 whitespace-nowrap text-xs font-semibold">
              <Icone className={cn("size-4", cor)} aria-hidden />
              {total}
              <span className="hidden xl:inline">{frase}</span>
            </span>
          );
        })}
        <span className="hidden items-center -space-x-2 xl:flex">
          {ausentes.slice(0, 5).map((a) => (
            <span key={a.id} title={`${a.nome} · ${a.motivos.map((m) => VISUAL[m.tipo].frase).join(" e ")}`}>
              <Avatar nome={a.nome} src={a.avatar_url} className="size-7 ring-2 ring-card" />
            </span>
          ))}
          {ausentes.length > 5 ? <span className="pl-3 text-xs font-medium text-muted-foreground">+{ausentes.length - 5}</span> : null}
        </span>
        <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform", aberto && "rotate-180")} aria-hidden />
      </button>

      {aberto ? (
        <div className="absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border bg-card p-3 shadow-lg">
          <p className="mb-2 text-xs font-semibold text-muted-foreground">Ausentes hoje</p>
          <ul className="max-h-80 space-y-2.5 overflow-y-auto">
            {ausentes.map((a) => (
              <li key={a.id} className="flex items-start gap-2.5">
                <Avatar nome={a.nome} src={a.avatar_url} className="size-8 shrink-0" />
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-sm font-medium">{a.nome}</p>
                  {a.motivos.map((m, i) => (
                    <p key={i} className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span className={cn("rounded-full px-2 py-0.5 font-medium", VISUAL[m.tipo].selo)}>{VISUAL[m.tipo].rotulo}</span>
                      {m.periodo}
                      {m.volta ? ` · volta ${m.volta}` : ""}
                    </p>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
