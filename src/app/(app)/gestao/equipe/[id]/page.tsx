import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Brain, Clock, LayoutDashboard } from "lucide-react";
import Link from "@/components/shared/link";
import { exigirUsuario } from "@/lib/auth";
import { ehLideranca } from "@/lib/permissions";
import { criarClienteServidor } from "@/lib/supabase/server";
import { GestaoAbas } from "@/features/perfis/gestao-abas";
import { IndicadoresDePonto, type Ponto } from "@/features/equipe/ponto";
import { ResumoDoMembro } from "@/features/equipe/resumo-membro";
import { resumirTarefas, type TarefaDoMembro } from "@/features/equipe/analise";
import { RelatorioDisc } from "@/features/perfis/relatorio-disc";
import type { PerfilComportamental } from "@/features/perfis/tipos";
import { hojeSP } from "@/features/divulgacao/tipos";
import { cn, diaBrasilia } from "@/lib/utils";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PAPEL_LABEL } from "@/types";
import type { Profile } from "@/types/database";

export const dynamic = "force-dynamic";

/** Perfil de um membro da equipe (liderança). */
export default async function MembroPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const { id } = await params;
  const { aba: abaPedida } = await searchParams;
  const aba = abaPedida === "ponto" ? "ponto" : abaPedida === "perfil" ? "perfil" : "resumo";
  const usuario = await exigirUsuario();
  if (!ehLideranca(usuario.role)) redirect("/dashboard");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await criarClienteServidor();
  const [pessoaR, pontoR, discR] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    // A RLS decide: gerente vê todos; líder, o próprio e o dos colaboradores.
    supabase.from("ponto_indicadores").select("*").eq("profile_id", id).order("inicio", { ascending: true }),
    // A RLS também protege o perfil comportamental (o líder não vê o do gerente).
    supabase.from("perfis_comportamentais").select("*").eq("profile_id", id).limit(1),
  ]);
  const pessoa = pessoaR.data as Profile | null;
  if (!pessoa) notFound();
  const disc = ((discR.data as PerfilComportamental[] | null) ?? [])[0] ?? null;
  const ponto = pontoR.error ? [] : ((pontoR.data as Ponto[] | null) ?? []);

  // Tarefas só para o resumo.
  let tarefas: TarefaDoMembro[] = [];
  let adiamentos: [string, number][] = [];
  if (aba === "resumo") {
    const colunas = "id, titulo, status, prazo, tag, solicitante, created_at";
    let r = await supabase.from("tarefas").select(colunas).or(`responsavel_id.eq.${id},colaborador_id.eq.${id},colaboradores.cs.{${id}}`).limit(1000);
    // Sem a migration 0099 não existe a lista de colaboradores.
    if (r.error) r = await supabase.from("tarefas").select(colunas).eq("responsavel_id", id).limit(1000);
    tarefas = ((r.data as { id: string; titulo: string; status: string; prazo: string | null; tag: string | null; solicitante: string | null; created_at: string }[] | null) ?? []).map((t) => ({
      ...t,
      prazo: t.prazo ? diaBrasilia(t.prazo) : null,
      criada: diaBrasilia(t.created_at),
    }));
    if (tarefas.length > 0) {
      const { data } = await supabase.from("tarefa_historico").select("motivo").eq("campo", "prazo").in("tarefa_id", tarefas.slice(0, 200).map((t) => t.id)).not("motivo", "is", null).limit(1000);
      const conta = new Map<string, number>();
      for (const e of (data as { motivo: string }[] | null) ?? []) conta.set(e.motivo, (conta.get(e.motivo) ?? 0) + 1);
      adiamentos = Array.from(conta.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3);
    }
  }
  const abas = [
    { chave: "resumo", href: `/gestao/equipe/${id}`, label: "Resumo", icone: LayoutDashboard },
    { chave: "ponto", href: `/gestao/equipe/${id}?aba=ponto`, label: "Indicadores de ponto", icone: Clock },
    { chave: "perfil", href: `/gestao/equipe/${id}?aba=perfil`, label: "Perfil comportamental", icone: Brain },
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader titulo="Gestão" descricao="Perfil do membro da equipe." />
      <GestaoAbas ativa="equipe" />

      <div className="flex flex-wrap items-center gap-4">
        <Avatar nome={pessoa.nome} src={pessoa.avatar_url} className="size-16 text-lg" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold">{pessoa.nome}</h2>
          <p className="text-sm text-muted-foreground">{pessoa.cargo ?? "Cargo não informado"}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{PAPEL_LABEL[pessoa.role]}</Badge>
            <a href={`mailto:${pessoa.email}`} className="text-xs text-muted-foreground hover:underline">
              {pessoa.email}
            </a>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/gestao/equipe">
              <ArrowLeft className="size-4" /> Voltar
            </Link>
          </Button>
        </div>
      </div>

      <nav aria-label="Seções do membro" className="inline-flex flex-wrap gap-1 rounded-full border bg-card p-1">
        {abas.map((a) => {
          const Icone = a.icone;
          return (
            <Link
              key={a.chave}
              href={a.href}
              aria-current={a.chave === aba ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                a.chave === aba ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
              )}
            >
              <Icone className="size-4" />
              {a.label}
            </Link>
          );
        })}
      </nav>

      {aba !== "perfil" && pontoR.error ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Indicadores de ponto: rode a migration 0103 no Supabase para ativar.</p>
      ) : null}
      {aba === "resumo" ? (
        <ResumoDoMembro nome={pessoa.nome} tarefas={resumirTarefas(tarefas, hojeSP())} adiamentos={adiamentos} disc={disc} ponto={ponto} />
      ) : aba === "ponto" ? (
        pontoR.error ? null : <IndicadoresDePonto periodos={ponto} />
      ) : disc ? (
        <RelatorioDisc perfil={disc} />
      ) : (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Sem perfil comportamental disponível para esta pessoa.</p>
      )}
    </div>
  );
}
