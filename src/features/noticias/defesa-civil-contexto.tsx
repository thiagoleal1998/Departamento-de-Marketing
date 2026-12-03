"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { alertasDoMunicipio, ordenarAlertas, RESUMO_VELHO_MS, type AlertaOficial, type DestinoOficial } from "./oficiais-leitura";

interface Estado {
  /** "velho": há dados, mas antigos; uma nova leitura está em andamento. */
  situacao: "carregando" | "ok" | "velho" | "erro";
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
    let espera: ReturnType<typeof setTimeout> | undefined;
    const buscar = (repetir: number) =>
      fetch("/api/alertas/defesa-civil")
        .then(async (r) => {
          if (!r.ok) throw new Error(String(r.status));
          const j = (await r.json()) as { alertas: AlertaOficial[]; quando: string };
          if (!Array.isArray(j.alertas)) throw new Error("formato");
          if (!vivo) return;
          const velho = Date.now() - Date.parse(j.quando) > RESUMO_VELHO_MS;
          setDados({ situacao: velho ? "velho" : "ok", alertas: j.alertas, quando: j.quando });
          // A leitura nova leva cerca de um minuto no servidor: confere de novo depois.
          if (velho && repetir > 0) espera = setTimeout(() => void buscar(repetir - 1), 90_000);
        })
        .catch(() => vivo && setDados({ situacao: "erro", alertas: [], quando: null }));
    setDados({ situacao: "carregando", alertas: [], quando: null });
    void buscar(3);
    return () => {
      vivo = false;
      clearTimeout(espera);
    };
  }, [tentativa]);

  const tentarDeNovo = useCallback(() => setTentativa((n) => n + 1), []);
  return <Contexto.Provider value={{ ...dados, tentarDeNovo }}>{children}</Contexto.Provider>;
}
