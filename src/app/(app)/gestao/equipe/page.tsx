import { redirect } from "next/navigation";
import { ArrowRight, Mail, MessageCircle, Users } from "lucide-react";
import Link from "@/components/shared/link";
import { exigirUsuario } from "@/lib/auth";
import { ehLideranca } from "@/lib/permissions";
import { criarClienteServidor } from "@/lib/supabase/server";
import { GestaoAbas } from "@/features/perfis/gestao-abas";
import { EquipeAbas } from "@/features/equipe/equipe-abas";
import { posicaoDoCargo } from "@/features/equipe/hierarquia";
import { FATOR_META, type FatorDisc } from "@/features/perfis/tipos";
import { hojeSP } from "@/features/divulgacao/tipos";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PAPEL_LABEL } from "@/types";
import type { Profile } from "@/types/database";

export const dynamic = "force-dynamic";

/** O apelido só aparece se acrescentar algo: se todas as palavras já estão no nome, é repetição. */
function apelidoDiferente(nome: string, apelido: string | null | undefined) {
  const palavras = (t: string) => t.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{M}/gu, "").split(/\s+/).filter(Boolean);
  const doNome = new Set(palavras(nome));
  return apelido && palavras(apelido).some((p) => !doNome.has(p)) ? apelido : null;
}

/** Número para o link do WhatsApp: sem o código do país, assume Brasil. */
const paraWhatsapp = (numero: string) => (numero.length <= 11 ? `55${numero}` : numero);

export default async function EquipePage() {
  const usuario = await exigirUsuario();
  if (!ehLideranca(usuario.role)) redirect("/dashboard");

  const supabase = await criarClienteServidor();
  const hoje = hojeSP();
  const [pessoasR, feriasR, folgasR, perfisR] = await Promise.all([
    // "*" para funcionar com ou sem as colunas opcionais (apelido e WhatsApp).
    supabase.from("profiles").select("*").eq("ativo", true),
    supabase.from("ferias").select("profile_id").lte("inicio", hoje).gte("fim", hoje),
    supabase.from("folgas").select("profile_id").lte("inicio", hoje).gte("fim", hoje),
    // A RLS decide quais perfis cada liderança vê.
    supabase.from("perfis_comportamentais").select("id, profile_id, perfil_primario"),
  ]);

  const pessoas = ((pessoasR.data as Profile[] | null) ?? []).sort(
    (a, b) => posicaoDoCargo(a.cargo, a.role) - posicaoDoCargo(b.cargo, b.role) || a.nome.localeCompare(b.nome, "pt-BR")
  );
  const ids = (r: { data: unknown }) => new Set(((r.data as { profile_id: string }[] | null) ?? []).map((x) => x.profile_id));
  const deFerias = ids(feriasR);
  const deFolga = ids(folgasR);
  const perfis = new Map(
    ((perfisR.data as { id: string; profile_id: string | null; perfil_primario: FatorDisc }[] | null) ?? [])
      .filter((p) => p.profile_id)
      .map((p) => [p.profile_id!, p])
  );

  return (
    <div className="space-y-6">
      <PageHeader titulo="Gestão" descricao="A equipe: membros e perfis comportamentais." />
      <GestaoAbas ativa="equipe" />
      <EquipeAbas ativa="membros" />

      {pessoas.length === 0 ? (
        <EmptyState icone={Users} titulo="Nenhum membro encontrado" descricao="Os usuários ativos do painel aparecem aqui." />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {pessoas.length} {pessoas.length === 1 ? "pessoa" : "pessoas"} na equipe.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {pessoas.map((p) => {
              const perfil = perfis.get(p.id);
              const fator = perfil ? FATOR_META[perfil.perfil_primario] : null;
              return (
                <Card key={p.id} className="h-full">
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <div className="flex items-start gap-3">
                      <Avatar nome={p.nome} src={p.avatar_url} className="size-14 shrink-0 text-base" />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold leading-tight">
                          <Link href={`/gestao/equipe/${p.id}`} className="hover:underline">
                            {p.nome}
                          </Link>
                        </h3>
                        {apelidoDiferente(p.nome, p.nome_exibicao) ? <p className="truncate text-xs text-muted-foreground">“{p.nome_exibicao}”</p> : null}
                        <p className="text-sm text-muted-foreground">{p.cargo ?? "Cargo não informado"}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary">{PAPEL_LABEL[p.role]}</Badge>
                      {deFerias.has(p.id) ? <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-900">De férias hoje</span> : null}
                      {deFolga.has(p.id) ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">De folga hoje</span> : null}
                    </div>

                    <div className="space-y-1 text-sm">
                      <a href={`mailto:${p.email}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                        <Mail className="size-4 shrink-0" />
                        <span className="truncate">{p.email}</span>
                      </a>
                      {p.whatsapp ? (
                        <a href={`https://wa.me/${paraWhatsapp(p.whatsapp)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                          <MessageCircle className="size-4 shrink-0" />
                          <span>WhatsApp</span>
                        </a>
                      ) : null}
                    </div>

                    <Link href={`/gestao/equipe/${p.id}`} className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                      Abrir perfil <ArrowRight className="size-3.5" />
                    </Link>

                    <div className="border-t pt-3 text-xs">
                      {perfil && fator ? (
                        <Link href={`/gestao/equipe/${p.id}?aba=perfil`} className="flex items-center justify-between gap-2 hover:underline">
                          <span>
                            Perfil: <span className={cn("font-semibold", fator.texto)}>{fator.nome} ({perfil.perfil_primario})</span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-medium text-primary">
                            Ver <ArrowRight className="size-3" />
                          </span>
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">Sem perfil comportamental disponível</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
