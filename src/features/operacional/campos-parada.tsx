"use client";

import { useEffect, useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";
import { TAREFA_STATUS_META, type TarefaStatus } from "@/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TIPOS_PROVA_PARADA, erroDaProva } from "./enviar-prova";

/** Motivo (obrigatório) e prova de quem pediu (opcional) para suspender ou cancelar uma tarefa. */
export function CamposParada({
  status,
  motivo,
  onMotivo,
  prova,
  onProva,
}: {
  status: TarefaStatus;
  motivo: string;
  onMotivo: (v: string) => void;
  prova: File | null;
  onProva: (f: File | null) => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const acao = status === "cancelada" ? "cancelamento" : "suspensão";

  function escolher(f: File | undefined) {
    if (!f) return;
    const e = erroDaProva(f);
    setErro(e);
    if (!e) onProva(f);
    if (campo.current) campo.current.value = "";
  }

  return (
    <div
      className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/70 p-3 dark:bg-amber-950/30"
      onPaste={(e) => {
        const f = Array.from(e.clipboardData.files).find((x) => x.type.startsWith("image/"));
        if (!f) return;
        e.preventDefault();
        e.stopPropagation(); // não deixa o print ir também para outro campo
        escolher(f);
      }}
    >
      <Label htmlFor="parada-motivo">
        Motivo {status === "cancelada" ? "do" : "da"} {acao} <span className="text-destructive">*</span>
      </Label>
      <Textarea id="parada-motivo" value={motivo} onChange={(e) => onMotivo(e.target.value)} rows={3} maxLength={500} placeholder={`Por que a tarefa foi para “${TAREFA_STATUS_META[status].label}”?`} />
      <input ref={campo} type="file" accept={TIPOS_PROVA_PARADA.join(",")} className="hidden" onChange={(e) => escolher(e.target.files?.[0])} />
      {prova ? (
        <div className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm">
          <Paperclip className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{prova.name}</span>
          <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Retirar a prova" onClick={() => onProva(null)}>
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={() => campo.current?.click()}>
          <Paperclip className="size-4" /> Anexar prova de quem solicitou (opcional)
        </Button>
      )}
      <p className="text-xs text-muted-foreground">Imagem ou PDF; também dá para colar um print com Ctrl+V. O motivo fica na linha do tempo do card.</p>
      {erro ? <p className="text-xs text-destructive">{erro}</p> : null}
    </div>
  );
}

/** Janela aberta quando o card é arrastado para Suspenso ou Cancelado. */
export function DialogoParada({
  status,
  titulo,
  aoCancelar,
  aoConfirmar,
}: {
  status: TarefaStatus;
  titulo: string;
  aoCancelar: () => void;
  aoConfirmar: (motivo: string, prova: File | null) => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [prova, setProva] = useState<File | null>(null);

  useEffect(() => {
    const aoTecla = (e: KeyboardEvent) => e.key === "Escape" && aoCancelar();
    document.addEventListener("keydown", aoTecla);
    return () => document.removeEventListener("keydown", aoTecla);
  }, [aoCancelar]);

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-8">
      <form
        role="dialog"
        aria-modal="true"
        aria-label={TAREFA_STATUS_META[status].label}
        className="w-full max-w-lg space-y-4 rounded-xl border bg-card p-5 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          if (motivo.trim()) aoConfirmar(motivo.trim(), prova);
        }}
      >
        <div>
          <h2 className="text-lg font-semibold">Mover para “{TAREFA_STATUS_META[status].label}”</h2>
          <p className="text-sm text-muted-foreground">{titulo}</p>
        </div>
        <CamposParada status={status} motivo={motivo} onMotivo={setMotivo} prova={prova} onProva={setProva} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={aoCancelar}>
            Voltar
          </Button>
          <Button type="submit" disabled={!motivo.trim()}>
            Confirmar
          </Button>
        </div>
      </form>
    </div>
  );
}
