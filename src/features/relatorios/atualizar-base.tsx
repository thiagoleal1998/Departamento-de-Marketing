"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SegmentacaoRD } from "@/lib/rd";
import { consultarSegmentacoesRD, salvarPosicaoDaBase } from "./base-leads-actions";
import type { PosicaoAtual } from "./base-leads-form";

const n = (v: number) => v.toLocaleString("pt-BR");

/**
 * Botão "Atualizar": relê a planilha (total e meses) e consulta no RD as segmentações, para trazer os ativos
 * quando uma delas corresponder. O número só é gravado quando a pessoa escolhe.
 */
export function AtualizarBase({ hoje, total, atual }: { hoje: string; total: number; atual: PosicaoAtual | null }) {
  const router = useRouter();
  const [consultando, setConsultando] = useState(false);
  const [lendo, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ itens?: SegmentacaoRD[]; erro?: string } | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const ocupado = consultando || lendo;

  async function atualizar() {
    setResultado(null);
    setMensagem(null);
    iniciar(() => router.refresh());
    setConsultando(true);
    setResultado(await consultarSegmentacoesRD().catch(() => ({ erro: "Não foi possível consultar o RD Station." })));
    setConsultando(false);
  }

  async function usar(s: SegmentacaoRD) {
    if (!atual || s.total === null) return;
    const dados = new FormData();
    Object.entries({ referencia: hoje, total: Math.max(total, s.total), ativos: s.total, plano: atual.plano, limite: atual.limite_ativos }).forEach(([k, v]) => dados.set(k, String(v)));
    setConsultando(true);
    const r = await salvarPosicaoDaBase(dados).catch(() => ({ erro: "Não foi possível salvar." }));
    setConsultando(false);
    setMensagem("erro" in r && r.erro ? r.erro : `Leads ativos de hoje salvos: ${n(s.total)}.`);
    iniciar(() => router.refresh());
  }

  const comTotal = resultado?.itens?.filter((s) => s.total !== null) ?? [];

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => void atualizar()} disabled={ocupado}>
        {ocupado ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Atualizar
      </Button>
      {resultado || consultando ? (
        <div className="basis-full space-y-2 rounded-xl border bg-card p-3 text-sm" aria-live="polite">
          {consultando && !resultado ? <p className="text-muted-foreground">Planilha relida. Consultando o RD Station…</p> : null}
          {resultado?.erro ? <p className="text-destructive">{resultado.erro}</p> : null}
          {resultado?.itens ? (
            comTotal.length === 0 ? (
              <p className="text-amber-600 dark:text-amber-400">A planilha foi relida, mas o RD não informou a contagem de contatos. Os leads ativos continuam sendo informados no campo abaixo.</p>
            ) : (
              <>
                <p className="text-muted-foreground">Planilha relida. Contagens encontradas no RD: confira qual corresponde aos leads ativos antes de usar.</p>
                <ul className="divide-y">
                  {comTotal.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                      <span>{s.nome}</span>
                      <span className="flex items-center gap-3">
                        <span className="font-semibold tabular-nums">{n(s.total!)}</span>
                        <Button type="button" size="sm" variant="outline" onClick={() => void usar(s)} disabled={ocupado || !atual}>
                          Usar como ativos
                        </Button>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )
          ) : null}
          {mensagem ? <p className="text-xs">{mensagem}</p> : null}
        </div>
      ) : null}
    </>
  );
}
