"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { alertasDoMunicipio, ordenarAlertas, type AlertaOficial, type DestinoOficial } from "./oficiais-leitura";

interface Estado {
  situacao: "carregando" | "ok" | "erro";
  alertas: AlertaOficial[];
  /** Quando o feed foi lido (o resumo fica guardado por alguns minutos). */
  quando: string | null;
  tentarDeNovo: () => void;
}

const Contexto = createContext<Estado>({ situacao: "carregando", alertas: [], quando: null, tentarDeNovo: () => {} });

export const useDefesaCivil = () => useContext(Contexto);

/** Avisos do INMET (vindos do servidor) junto com os da Defesa Civil já carregados. */
export function alertasDoDestino(d: DestinoOficial, defesaCivil: AlertaOficial[]): AlertaOficial[] {
  return d.municipio ? ordenarAlertas([...alertasDoMunicipio(defesaCivil, d.municipio), ...d.inmet]) : [];
}

/** Busca o resumo da Defesa Civil uma vez, depois que a tela abre (a primeira leitura pode levar mais de um minuto). */
export function ProvedorDefesaCivil({ children }: { children: React.ReactNode }) {
  const [dados, setDados] = useState<Omit<Estado, "tentarDeNovo">>({ situacao: "carregando", alertas: [], quando: null });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let vivo = true;
    setDados({ situacao: "carregando", alertas: [], quando: null });
    fetch("/api/alertas/defesa-civil")
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const j = (await r.json()) as { alertas: AlertaOficial[]; quando: string };
        if (!Array.isArray(j.alertas)) throw new Error("formato");
        if (vivo) setDados({ situacao: "ok", alertas: j.alertas, quando: j.quando });
      })
      .catch(() => vivo && setDados({ situacao: "erro", alertas: [], quando: null }));
    return () => {
      vivo = false;
    };
  }, [tentativa]);

  const tentarDeNovo = useCallback(() => setTentativa((n) => n + 1), []);
  return <Contexto.Provider value={{ ...dados, tentarDeNovo }}>{children}</Contexto.Provider>;
}
