"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { importarFunilRD, importarMesRD } from "./rd-ano-actions";

/** Busca o ano no RD, um mês por vez (a tela precisa ficar aberta). Meses já completos não são buscados de novo. */
export function BuscarAnoRD({ ano, meses }: { ano: number; meses: { valor: string; rotulo: string }[] }) {
  const router = useRouter();
  const [andamento, setAndamento] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [fim, setFim] = useState(false);

  async function buscar() {
    setAvisos([]);
    setFim(false);
    const falhou = () => ({ erro: "Não foi possível falar com o servidor." });
    setAndamento("Buscando o funil do ano…");
    const f = await importarFunilRD(ano).catch(falhou);
    if ("erro" in f && f.erro) setAvisos((a) => [...a, `Funil: ${f.erro}`]);
    for (const [i, m] of meses.entries()) {
      setAndamento(`Buscando ${m.rotulo} (${i + 1} de ${meses.length})…`);
      const r = await importarMesRD(m.valor).catch(falhou);
      if ("erro" in r && r.erro) {
        // Para no primeiro erro (pode ser o limite por hora); o que já veio fica guardado.
        setAvisos((a) => [...a, `${m.rotulo}: ${r.erro} Clique de novo mais tarde para continuar.`]);
        break;
      }
      router.refresh();
    }
    setAndamento(null);
    setFim(true);
    router.refresh();
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" variant="outline" onClick={() => void buscar()} disabled={!!andamento}>
          {andamento ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} Buscar {ano} no RD Station
        </Button>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {andamento ?? (meses.length === 0 ? "Os meses anteriores já foram buscados." : fim && avisos.length === 0 ? "Pronto." : "")}
        </span>
      </div>
      {avisos.map((a) => (
        <p key={a} className="text-xs text-destructive">
          {a}
        </p>
      ))}
    </div>
  );
}
