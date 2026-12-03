"use client";

import { ExternalLink, Loader2 } from "lucide-react";
import { formatarDataHora } from "@/lib/utils";
import { alertasDoDestino, useDefesaCivil } from "./defesa-civil-contexto";
import type { DestinoOficial } from "./oficiais-leitura";

const COR = {
  1: "bg-yellow-200 text-yellow-950",
  2: "bg-orange-500 text-white",
  3: "bg-red-600 text-white",
} as const;

const AVISO = "rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-900";

/** Alertas do INMET e da Defesa Civil para os destinos do slide, com o que não pôde ser conferido dito por extenso. */
export function BlocoOficiais({ destinos, inmetOk, municipiosOk }: { destinos: DestinoOficial[]; inmetOk: boolean; municipiosOk: boolean }) {
  const { situacao, alertas: defesaCivil, quando, tentarDeNovo } = useDefesaCivil();
  if (destinos.length === 0) return null;

  const lista = destinos.filter((d) => d.tipo === "nacional").map((d) => ({ d, alertas: alertasDoDestino(d, defesaCivil) }));
  const comAlerta = lista.filter((r) => r.alertas.length > 0);
  const semMunicipio = municipiosOk ? lista.filter((r) => !r.d.municipio) : [];
  const conferidos = lista.filter((r) => r.d.municipio && r.alertas.length === 0);
  const falhas = [inmetOk ? null : "o INMET", municipiosOk ? null : "a lista de municípios (IBGE)"].filter(Boolean);
  const consultadas = [inmetOk ? "no INMET" : null, situacao === "ok" ? "na Defesa Civil" : null].filter(Boolean).join(" e ");
  const internacionais = destinos.length - lista.length;

  return (
    <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Alertas oficiais · Defesa Civil e INMET</h3>
      {falhas.length > 0 ? <p className={AVISO}>Não foi possível consultar {falhas.join(" nem ")} agora. Atualize a página em instantes antes de considerar que não há alerta.</p> : null}
      {lista.length > 0 && situacao === "carregando" ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
          <Loader2 className="size-3.5 animate-spin" /> Consultando a Defesa Civil… o arquivo deles é grande e pode levar um minuto ou dois.
        </p>
      ) : null}
      {lista.length > 0 && situacao === "erro" ? (
        <p className={AVISO}>
          Não foi possível consultar a Defesa Civil agora. Não considere que não há alerta.{" "}
          <button type="button" onClick={tentarDeNovo} className="font-semibold underline">
            Tentar de novo
          </button>
        </p>
      ) : null}
      {lista.length > 0 && situacao === "velho" && quando ? (
        <p className={AVISO}>Os dados da Defesa Civil são de {formatarDataHora(quando)} e estão sendo atualizados. Podem faltar alertas novos.</p>
      ) : null}
      {comAlerta.map(({ d, alertas }) => (
        <div key={d.termo} className="space-y-1">
          <p className="text-sm font-medium">
            {d.nome}
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              município: {d.municipio?.[3]}/{d.municipio?.[1]}
            </span>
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
          Sem alerta {consultadas}: {conferidos.map((r) => r.d.nome).join(" · ")}
        </p>
      ) : null}
      {semMunicipio.length > 0 ? <p className="text-xs text-muted-foreground">Não conferidos (município não identificado): {semMunicipio.map((r) => r.d.nome).join(" · ")}</p> : null}
      {situacao === "ok" && quando ? <p className="text-[11px] text-muted-foreground">Defesa Civil consultada em {formatarDataHora(quando)}.</p> : null}
      {internacionais > 0 ? <p className="text-xs text-muted-foreground">Destinos no exterior não são cobertos por essas fontes.</p> : null}
    </div>
  );
}
