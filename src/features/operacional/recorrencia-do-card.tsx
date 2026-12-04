"use client";

import { useEffect, useState } from "react";
import { Loader2, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dataCurta } from "@/features/divulgacao/tipos";
import { CampoRecorrencia } from "./campo-recorrencia";
import { obterRecorrencia, pararRecorrencia, salvarRecorrencia, type RecorrenciaDoCardView } from "./recorrencia-actions";
import type { DadosRecorrencia } from "./recorrencia";

/** Seção "Recorrência" do card: salva sozinha, separada do "Salvar" do card. */
export function RecorrenciaDoCard({ tarefaId, prazo, versao }: { tarefaId: string; prazo: string; versao: number }) {
  const [info, setInfo] = useState<RecorrenciaDoCardView | null>(null);
  const [recorrente, setRecorrente] = useState(false);
  const [valor, setValor] = useState<DadosRecorrencia>({ datas: [], antecedencia: 0 });
  const [recarga, setRecarga] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [retorno, setRetorno] = useState<{ erro?: string; texto?: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    void obterRecorrencia(tarefaId)
      .then((r) => {
        if (!vivo) return;
        setInfo(r);
        setRecorrente(r.ativa);
        setValor({ datas: r.pendentes, antecedencia: r.antecedencia });
      })
      .catch(() => vivo && setInfo(null));
    return () => {
      vivo = false;
    };
  }, [tarefaId, versao, recarga]);

  if (!info) return null;
  if (!info.disponivel) return <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">Tarefa recorrente: rode a migration 0102 no Supabase para ativar.</p>;
  if (!info.podeEditar && !info.ativa) return null;

  async function salvar() {
    setSalvando(true);
    setRetorno(null);
    const falhou = () => ({ erro: "Não foi possível salvar. Tente novamente." });
    const r: { erro?: string; criados?: number } = recorrente ? await salvarRecorrencia(tarefaId, valor).catch(falhou) : await pararRecorrencia(tarefaId).catch(falhou);
    setSalvando(false);
    if (r.erro) return setRetorno({ erro: r.erro });
    setRetorno({ texto: recorrente ? `Recorrência salva.${r.criados ? ` ${r.criados} card(s) já criado(s) no quadro.` : ""}` : "Recorrência desligada." });
    setRecarga((n) => n + 1);
  }

  return (
    <section className="space-y-3 rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Repeat className="size-4 text-primary" /> Recorrência
        </h3>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={recorrente} onChange={(e) => setRecorrente(e.target.checked)} disabled={!info.podeEditar} />
          Tarefa recorrente
        </label>
      </div>
      {info.geradas.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          {info.geradas.length} {info.geradas.length === 1 ? "card já criado" : "cards já criados"} por esta série (último: {dataCurta(info.geradas[info.geradas.length - 1])}).
        </p>
      ) : null}
      {info.ativa && info.pendentes.length === 0 ? <p className="text-xs text-amber-600 dark:text-amber-400">Não há mais datas programadas. Adicione novas para continuar.</p> : null}
      {recorrente && info.podeEditar ? (
        <>
          <CampoRecorrencia idBase="td-rec" valor={valor} onChange={setValor} prazo={prazo} />
          <p className="text-xs text-muted-foreground">Os próximos cards copiam o que está salvo no card de origem. Salve o card antes, se mudou algo.</p>
        </>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        {info.podeEditar && (recorrente || info.ativa) ? (
          <Button type="button" size="sm" onClick={() => void salvar()} disabled={salvando}>
            {salvando ? <Loader2 className="size-4 animate-spin" /> : null} Salvar recorrência
          </Button>
        ) : null}
        {retorno?.erro ? <span className="text-xs text-destructive">{retorno.erro}</span> : null}
        {retorno?.texto ? <span className="text-xs text-emerald-600">{retorno.texto}</span> : null}
      </div>
    </section>
  );
}
