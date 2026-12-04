import Link from "@/components/shared/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { ehLideranca } from "@/lib/permissions";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { PerfilComportamental } from "@/features/perfis/tipos";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { formatarData } from "@/lib/utils";
import { RelatorioDisc } from "@/features/perfis/relatorio-disc";

export const dynamic = "force-dynamic";

export default async function PerfilDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const usuario = await exigirUsuario();
  if (!ehLideranca(usuario.role)) redirect("/dashboard");

  const supabase = await criarClienteServidor();
  // A RLS retorna vazio quando o líder tenta abrir o perfil do gerente.
  const { data } = await supabase
    .from("perfis_comportamentais")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  const p = data as PerfilComportamental | null;
  if (!p) notFound();

  let foto: string | null = null;
  if (p.profile_id) {
    const { data: u } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", p.profile_id)
      .maybeSingle();
    foto = (u as { avatar_url: string | null } | null)?.avatar_url ?? null;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar nome={p.nome} src={foto} className="size-20 text-xl" />
        <div className="min-w-0 flex-1">
      <PageHeader
        titulo={p.nome}
        descricao={`${p.pesquisa ?? "Perfil comportamental"}${
          p.concluido_em ? ` · concluído em ${formatarData(p.concluido_em)}` : ""
        }`}
        acoes={
          <Button asChild variant="outline">
            <Link href="/gestao/perfis">
              <ArrowLeft className="size-4" /> Voltar
            </Link>
          </Button>
        }
      />
        </div>
      </div>

      <RelatorioDisc perfil={p} />
    </div>
  );
}
