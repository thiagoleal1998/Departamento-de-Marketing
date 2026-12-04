import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Brain } from "lucide-react";
import Link from "@/components/shared/link";
import { exigirUsuario } from "@/lib/auth";
import { ehLideranca } from "@/lib/permissions";
import { criarClienteServidor } from "@/lib/supabase/server";
import { GestaoAbas } from "@/features/perfis/gestao-abas";
import { IndicadoresDePonto, type Ponto } from "@/features/equipe/ponto";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PAPEL_LABEL } from "@/types";
import type { Profile } from "@/types/database";

export const dynamic = "force-dynamic";

/** Perfil de um membro da equipe (liderança). */
export default async function MembroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await exigirUsuario();
  if (!ehLideranca(usuario.role)) redirect("/dashboard");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await criarClienteServidor();
  const [pessoaR, pontoR, discR] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    // A RLS decide: gerente vê todos; líder, o próprio e o dos colaboradores.
    supabase.from("ponto_indicadores").select("*").eq("profile_id", id).order("inicio", { ascending: true }),
    supabase.from("perfis_comportamentais").select("id").eq("profile_id", id).limit(1),
  ]);
  const pessoa = pessoaR.data as Profile | null;
  if (!pessoa) notFound();
  const disc = ((discR.data as { id: string }[] | null) ?? [])[0];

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
          {disc ? (
            <Button asChild variant="outline" size="sm">
              <Link href={`/gestao/perfis/${disc.id}`}>
                <Brain className="size-4" /> Perfil comportamental
              </Link>
            </Button>
          ) : null}
          <Button asChild variant="outline" size="sm">
            <Link href="/gestao/equipe">
              <ArrowLeft className="size-4" /> Voltar
            </Link>
          </Button>
        </div>
      </div>

      {pontoR.error ? (
        <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">Indicadores de ponto: rode a migration 0103 no Supabase para ativar.</p>
      ) : (
        <IndicadoresDePonto periodos={(pontoR.data as Ponto[] | null) ?? []} />
      )}
    </div>
  );
}
