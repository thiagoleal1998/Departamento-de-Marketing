import Link from "@/components/shared/link";
import { Brain, Users } from "lucide-react";
import { cn } from "@/lib/utils";

/** Seções dentro de Gestão > Equipe. */
export function EquipeAbas({ ativa }: { ativa: "membros" | "perfis" }) {
  const abas = [
    { chave: "membros", href: "/gestao/equipe", label: "Membros", icone: Users },
    { chave: "perfis", href: "/gestao/perfis", label: "Perfis comportamentais", icone: Brain },
  ] as const;
  return (
    <nav aria-label="Seções da Equipe" className="inline-flex flex-wrap gap-1 rounded-full border bg-card p-1">
      {abas.map((a) => {
        const Icone = a.icone;
        return (
          <Link
            key={a.chave}
            href={a.href}
            aria-current={a.chave === ativa ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              a.chave === ativa ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
            )}
          >
            <Icone className="size-4" />
            {a.label}
          </Link>
        );
      })}
    </nav>
  );
}
