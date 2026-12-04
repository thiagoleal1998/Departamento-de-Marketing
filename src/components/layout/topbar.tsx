import Link from "@/components/shared/link";
import { NomeMarca } from "@/components/shared/nome-marca";
import { LogOut } from "lucide-react";
import { BotaoChatTopo } from "@/features/chat/botao-chat-topo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { sair } from "@/features/auth/actions";
import { NotificacoesBell } from "@/features/notificacoes/bell";
import { AtivarPush } from "@/features/notificacoes/ativar-push";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { AtualizarPagina } from "@/components/layout/atualizar-pagina";
import { Suspense } from "react";
import { PresencaOnline } from "@/features/atividade/presenca-online";
import { AusentesHoje } from "@/features/folgas/ausentes-hoje";
import { ehLideranca } from "@/lib/permissions";
import { obterNotificacoes } from "@/features/notificacoes/data";
import { PAPEL_LABEL } from "@/types";
import type { Profile } from "@/types/database";

export async function Topbar({
  usuario,
  nomePainel,
  chatNaoLidas = 0,
}: {
  usuario: Profile;
  nomePainel: string;
  chatNaoLidas?: number;
}) {
  const { itens, naoLidas } = await obterNotificacoes();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-card px-4 sm:px-6">
      {/* Abaixo de xl a barra é compacta (tablet): o nome do departamento não pode ser espremido. */}
      <div className="min-w-0 sm:shrink-0 sm:whitespace-nowrap lg:hidden">
        <NomeMarca />
      </div>
      <div className="hidden items-center gap-2 sm:flex lg:mr-auto">
        {ehLideranca(usuario.role) ? (
          <Suspense fallback={<div className="h-9 w-40 animate-pulse rounded-full bg-muted/60" />}>
            <PresencaOnline euId={usuario.id} compacto />
          </Suspense>
        ) : null}
        <Suspense fallback={null}>
          <AusentesHoje />
        </Suspense>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 xl:gap-3">
        <AtivarPush />
        <AtualizarPagina />
        <ThemeToggle />
        <BotaoChatTopo naoLidas={chatNaoLidas} />
        <NotificacoesBell itens={itens} naoLidas={naoLidas} />
        <Badge variant="secondary" className="hidden xl:inline-flex">
          {PAPEL_LABEL[usuario.role]}
        </Badge>
        <Link
          href="/perfil"
          className="flex items-center gap-3 rounded-lg px-1 py-1 transition-colors hover:bg-accent/50"
          title="Meu perfil"
        >
          <div className="hidden whitespace-nowrap text-right xl:block">
            <p className="text-sm font-medium leading-tight">{usuario.nome}</p>
            <p className="text-xs text-muted-foreground">
              {usuario.cargo ?? "—"}
            </p>
          </div>
          <Avatar nome={usuario.nome} src={usuario.avatar_url} />
        </Link>
        <form action={sair}>
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            title="Sair"
            aria-label="Sair"
          >
            <LogOut className="size-4" />
          </Button>
        </form>
      </div>
    </header>
  );
}
