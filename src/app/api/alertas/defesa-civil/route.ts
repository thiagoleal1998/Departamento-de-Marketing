import { NextResponse } from "next/server";
import { consultarDefesaCivil } from "@/features/noticias/oficiais";

// O feed da Defesa Civil é grande e lento: a rota tem bem mais tempo que as telas.
export const maxDuration = 300;

/** Resumo dos alertas da Defesa Civil em vigor (dados públicos do IDAP). */
export async function GET() {
  try {
    const dados = await consultarDefesaCivil();
    return NextResponse.json(dados, { headers: { "Cache-Control": "public, max-age=0, s-maxage=600, stale-while-revalidate=1800" } });
  } catch (e) {
    console.error("[alertas oficiais] Defesa Civil:", e instanceof Error ? e.message : e);
    return NextResponse.json({ erro: "Defesa Civil indisponível" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
