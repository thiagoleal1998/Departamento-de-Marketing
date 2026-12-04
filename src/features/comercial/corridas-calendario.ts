import type { ItemCalendario } from "@/features/calendario/lista-calendario";
import { LINK_CORRIDAS, type Corrida } from "./corridas";

const MAX_DIAS = 200;

/** Começo e fim de cada corrida viram itens em destaque; os dias do meio, marcas discretas. */
export function itensDasCorridas(corridas: Corrida[]): ItemCalendario[] {
  return corridas.flatMap((c, n) => {
    const inicio = c.inicio ?? c.fim;
    const dias: string[] = [];
    for (let t = Date.parse(inicio); t <= Date.parse(c.fim) && dias.length < MAX_DIAS; t += 86_400_000) dias.push(new Date(t).toISOString().slice(0, 10));
    if (dias[dias.length - 1] !== c.fim) dias.push(c.fim);
    return dias.map((data) => {
      const comeca = data === c.inicio;
      const termina = data === c.fim;
      const nome = comeca && termina ? c.hotel : comeca ? `Começa: ${c.hotel}` : termina ? `Termina: ${c.hotel}` : c.hotel;
      return {
        id: `corrida:${n}:${data}`,
        nome,
        data,
        status: "Em período de vendas",
        tipo: "Corrida de vendas",
        canais: [],
        responsaveis: [],
        tipo_post: null,
        objetivo: [c.condicao, c.premio ? `Prêmio: ${c.premio}` : ""].filter(Boolean).join(" · "),
        publico: [],
        tags: null,
        href: LINK_CORRIDAS,
        discreto: !comeca && !termina,
      };
    });
  });
}
