import { NextResponse, type NextRequest } from "next/server";
import { servicoDisponivel } from "@/lib/supabase/admin";
import { sincronizarDivulgacao } from "@/features/divulgacao/sincronizar";
import { sincronizarTreinamentos } from "@/features/calendario/treinamentos-sync";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Todo dia às 10:30 (horário de Brasília), pelo agendador da Vercel (Authorization: Bearer CRON_SECRET). */
export async function GET(req: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  if (!servicoDisponivel()) {
    return NextResponse.json({ erro: "serviço indisponível" }, { status: 503 });
  }
  // Os treinamentos online vêm de outra planilha: a falha de uma leitura não impede a outra.
  const treinamentos = await sincronizarTreinamentos().catch((e) => ({ erro: e instanceof Error ? e.message : "falha" }));
  try {
    return NextResponse.json({ ok: true, ...(await sincronizarDivulgacao("agendado")), treinamentos });
  } catch (e) {
    return NextResponse.json({ erro: e instanceof Error ? e.message : "falha", treinamentos }, { status: 502 });
  }
}
