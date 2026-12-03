import { ExternalLink } from "lucide-react";
import { formatarDataHora } from "@/lib/utils";
import type { DestinoMonitorado } from "./destinos";
import type { FontesOficiais, OficiaisDoDestino } from "./oficiais";

const COR = {
  1: "bg-yellow-200 text-yellow-950",
  2: "bg-orange-500 text-white",
  3: "bg-red-600 text-white",
} as const;

/** Alertas do INMET e da Defesa Civil para os destinos do slide, com o que não pôde ser conferido dito por extenso. */
export function BlocoOficiais({ destinos, oficiais, fontes }: { destinos: DestinoMonitorado[]; oficiais: Map<string, OficiaisDoDestino>; fontes: FontesOficiais }) {
  if (destinos.length === 0) return null;
  const lista = destinos.map((d) => oficiais.get(d.termo.toLowerCase())).filter((x): x is OficiaisDoDestino => !!x);
  const comAlerta = lista.filter((r) => r.alertas.length > 0);
  const semMunicipio = fontes.municipios ? lista.filter((r) => !r.local) : [];
  const conferidos = lista.filter((r) => r.local && r.alertas.length === 0);
  const falhas = [fontes.inmet ? null : "o INMET", fontes.defesaCivil ? null : "a Defesa Civil", fontes.municipios ? null : "a lista de municípios (IBGE)"].filter(Boolean);
  const consultadas = [fontes.inmet ? "INMET" : null, fontes.defesaCivil ? "Defesa Civil" : null].filter(Boolean).join(" e ");
  const internacionais = destinos.filter((d) => d.tipo === "internacional").length;

  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Alertas oficiais · Defesa Civil e INMET</h3>
      {falhas.length > 0 ? (
        <p className="rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
          Não foi possível consultar {falhas.join(" nem ")} agora. Atualize a página em instantes antes de considerar que não há alerta.
        </p>
      ) : null}
      {comAlerta.map(({ destino, local, alertas }) => (
        <div key={destino.termo} className="space-y-1">
          <p className="text-sm font-medium">
            {destino.nome}
            <span className="ml-2 text-xs font-normal text-muted-foreground">município: {local}</span>
          </p>
          <ul className="space-y-1">
            {alertas.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${COR[a.nivel]}`}>{a.severidade}</span>
                <span className="font-medium">{a.evento}</span>
                {a.parcial ? <span className="italic text-muted-foreground">em áreas do estado (confira se atinge o município)</span> : null}
                <span className="text-muted-foreground">
                  {a.orgao} · {Date.parse(a.inicio) > Date.now() ? `de ${formatarDataHora(a.inicio)} ` : ""}até {formatarDataHora(a.fim)}
                </span>
                {a.link ? (
                  <a href={a.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-primary hover:underline">
                    ver aviso <ExternalLink className="size-3" />
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {conferidos.length > 0 && consultadas ? (
        <p className="text-xs text-muted-foreground">
          Sem alerta no {consultadas}: {conferidos.map((r) => r.destino.nome).join(" · ")}
        </p>
      ) : null}
      {semMunicipio.length > 0 ? (
        <p className="text-xs text-muted-foreground">Não conferidos (município não identificado): {semMunicipio.map((r) => r.destino.nome).join(" · ")}</p>
      ) : null}
      {internacionais > 0 ? <p className="text-xs text-muted-foreground">Destinos no exterior não são cobertos por essas fontes.</p> : null}
    </div>
  );
}
