import { NextResponse, type NextRequest } from "next/server";
import { servicoDisponivel } from "@/lib/supabase/admin";
import { executarLembretes } from "@/features/lembretes/executar";
import { avisarCorridasEncerradas } from "@/features/comercial/corridas-ganhador";
import { executarAntecipacao } from "@/features/antecipacao/executar";
import { gerarRecorrentes } from "@/features/operacional/recorrencia-servidor";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Chamada diária pelo agendador da Vercel (Authorization: Bearer CRON_SECRET). */
export async function GET(req: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  if (!servicoDisponivel()) {
    return NextResponse.json({ erro: "serviço indisponível" }, { status: 503 });
  }
  // Primeiro os cards recorrentes do dia, para já entrarem nos lembretes.
  const recorrentes = await gerarRecorrentes().catch(() => 0);
  const corridas = await avisarCorridasEncerradas().catch((e) => {
    console.error("[corrida encerrada]", e);
    return 0;
  });
  const antecipacao = await executarAntecipacao().catch((e) => {
    console.error("[antecipação]", e);
    return null;
  });
  return NextResponse.json({ recorrentes, corridas, antecipacao, ...(await executarLembretes()) });
}
