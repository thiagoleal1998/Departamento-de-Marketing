"use client";

import { X } from "lucide-react";
import { Select } from "@/components/ui/select";
import { MAX_COLABORADORES } from "./colaboradores";

/** Vários colaboradores: cada escolha vira uma etiqueta que pode ser retirada. */
export function SeletorColaboradores({
  id,
  pessoas,
  responsavelId,
  valor,
  onChange,
}: {
  id: string;
  pessoas: { id: string; nome: string }[];
  responsavelId: string;
  valor: string[];
  onChange: (ids: string[]) => void;
}) {
  const escolhidos = valor.filter((x) => x !== responsavelId);
  const disponiveis = pessoas.filter((p) => p.id !== responsavelId && !escolhidos.includes(p.id));
  const nome = (pid: string) => pessoas.find((p) => p.id === pid)?.nome ?? "Pessoa inativa";

  return (
    <div className="space-y-2">
      <Select
        id={id}
        value=""
        onChange={(e) => e.target.value && onChange([...escolhidos, e.target.value])}
        disabled={disponiveis.length === 0 || escolhidos.length >= MAX_COLABORADORES}
      >
        <option value="">{escolhidos.length === 0 ? "Sem colaborador" : "Adicionar outro…"}</option>
        {disponiveis.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </Select>
      {escolhidos.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {escolhidos.map((pid) => (
            <li key={pid} className="inline-flex items-center gap-1 rounded-full border bg-muted/50 py-0.5 pl-3 pr-1 text-sm">
              {nome(pid)}
              <button
                type="button"
                className="grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Retirar ${nome(pid)}`}
                onClick={() => onChange(escolhidos.filter((x) => x !== pid))}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
