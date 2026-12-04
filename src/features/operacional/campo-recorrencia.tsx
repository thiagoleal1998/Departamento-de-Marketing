"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputData } from "@/components/ui/input-data";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { diaSemana, dataCurta, hojeSP } from "@/features/divulgacao/tipos";
import { ANTECEDENCIAS, FREQUENCIAS, gerarDatas, limparDatas, MAX_DATAS, type DadosRecorrencia, type Frequencia } from "./recorrencia";

/** Escolha das datas: repetição (preenche várias de uma vez) e/ou datas avulsas, com a antecedência de criação. */
export function CampoRecorrencia({ idBase, valor, onChange, prazo }: { idBase: string; valor: DadosRecorrencia; onChange: (v: DadosRecorrencia) => void; prazo: string }) {
  const [frequencia, setFrequencia] = useState<Frequencia>("semanal");
  const [ate, setAte] = useState("");
  const [avulsa, setAvulsa] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const hoje = hojeSP();

  function juntar(novas: string[]) {
    const todas = limparDatas([...valor.datas, ...novas.filter((d) => d >= hoje)]);
    setAviso(todas.length > MAX_DATAS ? `Só cabem ${MAX_DATAS} datas.` : null);
    onChange({ ...valor, datas: todas.slice(0, MAX_DATAS) });
  }

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-freq`}>Repetir</Label>
          <Select id={`${idBase}-freq`} value={frequencia} onChange={(e) => setFrequencia(e.target.value as Frequencia)}>
            {FREQUENCIAS.map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-ate`}>Até</Label>
          <InputData id={`${idBase}-ate`} value={ate} min={hoje} onChange={(e) => setAte(e.target.value)} />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            if (!ate) return setAviso("Informe até quando repetir.");
            const novas = gerarDatas(prazo || hoje, frequencia, ate);
            if (novas.length === 0) return setAviso("Nenhuma data nesse intervalo.");
            juntar(novas);
          }}
        >
          Gerar datas
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">A repetição conta a partir do prazo do card. “Dia útil” pula fim de semana, mas não feriados.</p>

      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-avulsa`}>Ou escolha uma data</Label>
          <InputData id={`${idBase}-avulsa`} value={avulsa} min={hoje} onChange={(e) => setAvulsa(e.target.value)} />
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={!avulsa}
          onClick={() => {
            juntar([avulsa]);
            setAvulsa("");
          }}
        >
          <Plus className="size-4" /> Adicionar
        </Button>
      </div>

      {valor.datas.length > 0 ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {valor.datas.length} {valor.datas.length === 1 ? "data escolhida" : "datas escolhidas"}
            </span>
            <button type="button" className="font-medium text-primary hover:underline" onClick={() => onChange({ ...valor, datas: [] })}>
              Limpar
            </button>
          </div>
          <ul className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
            {valor.datas.map((d) => (
              <li key={d} className="inline-flex items-center gap-1 rounded-full border bg-card py-0.5 pl-2.5 pr-1 text-xs tabular-nums">
                {diaSemana(d).slice(0, 3)} {dataCurta(d)}
                {d.slice(0, 4) !== hoje.slice(0, 4) ? `/${d.slice(0, 4)}` : ""}
                <button type="button" aria-label={`Tirar ${dataCurta(d)}`} onClick={() => onChange({ ...valor, datas: valor.datas.filter((x) => x !== d) })} className="rounded-full p-0.5 hover:bg-accent">
                  <X className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Nenhuma data escolhida ainda.</p>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`${idBase}-ant`}>Criar cada card</Label>
        <Select id={`${idBase}-ant`} value={String(valor.antecedencia)} onChange={(e) => onChange({ ...valor, antecedencia: Number(e.target.value) })}>
          {ANTECEDENCIAS.map(([v, r]) => (
            <option key={v} value={v}>
              {r}
            </option>
          ))}
        </Select>
        <p className="text-xs text-muted-foreground">Cada data escolhida é o prazo do card que será criado.</p>
      </div>
      {aviso ? <p className="text-xs text-destructive">{aviso}</p> : null}
    </div>
  );
}
