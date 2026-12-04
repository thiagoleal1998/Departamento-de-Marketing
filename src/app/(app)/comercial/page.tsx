import Link from "@/components/shared/link";
import { AlertTriangle, ExternalLink, Handshake } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { ehLideranca } from "@/lib/permissions";
import { criarClienteServidor } from "@/lib/supabase/server";
import { servicoDisponivel } from "@/lib/supabase/admin";
import { ListaProdutos, type ProdutoView } from "@/features/comercial/cards";
import { BotaoSincronizar } from "@/features/comercial/botao-sincronizar";
import { BotaoMarcarVisto } from "@/features/comercial/botao-visto";
import { ConferenciaPainel } from "@/features/comercial/conferencia-painel";
import { conferir, type LpCompleta, type LpSistema } from "@/features/comercial/conferencia";
import { achaComplexos, mesclarDuplicados, nomeCorreto } from "@/features/comercial/ajustes";
import { ROTULO_SITUACAO } from "@/features/comercial/conferencia";
import { MarcarVisto } from "@/features/notificacoes/marcar-visto";
import { PeriodosSazonais } from "@/features/comercial/sazonal-painel";
import { BuscaGeral, type ItemBusca } from "@/features/comercial/busca-geral";
import { sincronizarPeriodo } from "@/features/comercial/sazonal";
import { buscarCondicoes, condicoesPlanilhaUrl } from "@/features/comercial/condicoes";
import { CondicoesPainel } from "@/features/comercial/condicoes-painel";
import { hojeSP } from "@/features/divulgacao/tipos";
import {
  PERIODOS_SAZONAIS,
  hotelCombina,
  planilhaSazonalUrl,
  type HotelSazonal,
  type PeriodoView,
  type SazonalNoCard,
} from "@/features/comercial/sazonal-tipos";
import {
  DIAS_DESTAQUE,
  PLANILHA_URL,
  type AlteracaoComercial,
  type InfoSincronizacao,
  type ProdutoComercial,
} from "@/features/comercial/tipos";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const FUSO = "America/Sao_Paulo";

function quando(iso: string | null, curto = false): string {
  if (!iso) return "nunca";
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: FUSO,
    day: "2-digit",
    month: "2-digit",
    ...(curto ? {} : { year: "numeric" }),
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Tipo (manual ou automática) e detalhe da última sincronização. */
const ORIGEM: Record<string, { tipo: "Manual" | "Automática"; detalhe: string }> = {
  manual: { tipo: "Manual", detalhe: "botão Sincronizar agora" },
  planilha: { tipo: "Automática", detalhe: "ao editar a planilha" },
  agendado: { tipo: "Automática", detalhe: "horário agendado" },
};

interface Linha {
  chave: string;
  secao: string;
  nome: string;
  ordem: number;
  tag: string | null;
  tag_cor: string | null;
  campos: ProdutoComercial["campos"];
}

export default async function ComercialPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string; alterados?: string; vistas?: string; abrir?: string }>;
}) {
  const { aba: abaRaw, alterados, vistas: verVistas, abrir } = await searchParams;
  const usuario = await exigirUsuario();
  const supabase = await criarClienteServidor();

  // O destaque dura DIAS_DESTAQUE dias, mas só mostra o que mudou depois de a pessoa marcar como visto.
  const desdeJanela = new Date(Date.now() - DIAS_DESTAQUE * 86_400_000).toISOString();
  const visto = usuario.comercial_visto_em ?? null;
  const incluirVistas = verVistas === "1";
  const desde = !incluirVistas && visto && visto > desdeJanela ? visto : desdeJanela;
  const { count: jaVistas } = visto && visto > desdeJanela
    ? await supabase.from("comercial_alteracoes").select("id", { count: "exact", head: true }).gte("detectado_em", desdeJanela).lte("detectado_em", visto).neq("tipo", "removido")
    : { count: 0 };
  // Períodos sazonais (Black November…): relê a planilha se a última leitura tem mais de 10 minutos.
  const lerSyncSazonal = () => supabase.from("comercial_sazonal_sync").select("*");
  let { data: sazSyncData, error: sazErro } = await lerSyncSazonal();
  const semTabelaSazonal = !!sazErro;
  if (!semTabelaSazonal && servicoDisponivel()) {
    const lidos = (sazSyncData as { periodo: string; sincronizado_em: string | null; encerrado_em?: string | null }[] | null) ?? [];
    const velhos = PERIODOS_SAZONAIS.filter((p) => {
      const lido = lidos.find((x) => x.periodo === p.id);
      if (lido?.encerrado_em) return false;
      const ult = lido?.sincronizado_em;
      return !ult || Date.now() - new Date(ult).getTime() > 10 * 60_000;
    });
    for (const p of velhos) await sincronizarPeriodo(p, "pagina").catch(() => undefined);
    if (velhos.length > 0) ({ data: sazSyncData } = await lerSyncSazonal());
  }
  const { data: sazData } = semTabelaSazonal
    ? { data: null }
    : await supabase.from("comercial_sazonal").select("*").order("ordem", { ascending: true }).limit(2000);

  const [{ data: prodData }, { data: altData }, { data: infoData }, { data: lpData }] = await Promise.all([
    supabase.from("comercial_produtos").select("chave, secao, nome, ordem, tag, tag_cor, campos").order("ordem", { ascending: true }).limit(2000),
    supabase.from("comercial_alteracoes").select("*").gte("detectado_em", desde).order("detectado_em", { ascending: false }).limit(500),
    supabase.from("comercial_sync").select("*").eq("id", 1).maybeSingle(),
    supabase.from("landing_pages").select("id, nome, grupo, status_patrocinio, url, destino, cidade, estado, pais, dominio, observacoes").limit(3000),
  ]);
  // A conferência ignora as LPs do grupo "antigas" (aba LP's antigas da planilha de LPs).
  const lps = ((lpData as LpSistema[] | null) ?? []).filter((l) => (l.grupo ?? "").trim().toLowerCase() !== "antigas");
  const linhas = (prodData as Linha[] | null) ?? [];
  const alteracoes = (altData as AlteracaoComercial[] | null) ?? [];
  const info = (infoData as InfoSincronizacao | null) ?? null;

  // Alteração mais recente de cada produto.
  const recente = new Map<string, AlteracaoComercial>();
  for (const a of alteracoes) if (!recente.has(a.chave) && a.tipo !== "removido") recente.set(a.chave, a);
  const removidos = alteracoes.filter((a) => a.tipo === "removido");

  // Hotéis dos períodos sazonais, com a data de atualização só enquanto o destaque vale.
  const dataCurta = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit" });
  const recenteSaz = (iso: string | null) => (iso && iso > desdeJanela ? dataCurta(iso) : null);
  const sazSyncPor = new Map(((sazSyncData as { periodo: string; sincronizado_em: string | null; erro: string | null; encerrado_em?: string | null }[] | null) ?? []).map((x) => [x.periodo, x]));
  const periodosView: PeriodoView[] = PERIODOS_SAZONAIS.map((p) => ({
    id: p.id,
    nome: p.nome,
    url: planilhaSazonalUrl(p),
    hoteis: ((sazData as HotelSazonal[] | null) ?? []).filter((h) => h.periodo === p.id).map((h) => ({ ...h, atualizadoEm: recenteSaz(h.alterado_em) })),
    sincronizadoEm: sazSyncPor.get(p.id)?.sincronizado_em ? quando(sazSyncPor.get(p.id)!.sincronizado_em) : null,
    erro: sazSyncPor.get(p.id)?.erro ?? null,
    encerradoEm: sazSyncPor.get(p.id)?.encerrado_em ? quando(sazSyncPor.get(p.id)!.encerrado_em!) : null,
  }));
  // Campanha encerrada some dos produtos, da busca e do selo da aba.
  const emVigor = periodosView.filter((p) => !p.encerradoEm);
  const totalSazAtualizados = emVigor.reduce((n, p) => n + p.hoteis.filter((h) => h.atualizadoEm).length, 0);
  /** Condições da Black (e outros períodos) que valem para um produto, achadas pelo nome do hotel. */
  const sazonaisDe = (nomes: string[]): SazonalNoCard[] =>
    emVigor.flatMap((p) => {
      const h = p.hoteis.find((x) => nomes.some((n) => hotelCombina(x.hotel, n)));
      return h
        ? [{ periodoId: p.id, periodoNome: p.nome, hotel: h.hotel, status: h.status, condicao: h.condicao, vendas: h.vendas, hospedagens: h.hospedagens, observacao: h.observacao, atualizadoEm: h.atualizadoEm, anterior: h.anterior }]
        : [];
    });

  const secoes = Array.from(new Set(linhas.map((l) => l.secao)));
  const ATIVOS = "Produtos ativos";
  const SAZONAL = "Períodos sazonais";
  const CONFERENCIA = "Conferência com as LPs";
  const CORRIDAS = "Corrida de vendas";
  const EXCLUSIVAS = "Condições exclusivas";
  const complexos = achaComplexos(linhas);
  const emitidos = new Set<string>();
  const todos: ProdutoView[] = [];
  for (const l of linhas) {
    const cx = complexos.get(l.chave);
    if (cx) {
      // Complexo: um único card, com cada hotel separado dentro dele.
      if (emitidos.has(cx.nome)) continue;
      emitidos.add(cx.nome);
      const membros = cx.partes.map((pt) => ({ pt, l: linhas.find((x) => x.chave === pt.chave)! }));
      const mudancas = membros.flatMap(({ pt, l: m }) =>
        (recente.get(m.chave)?.mudancas ?? []).map((x) => ({ ...x, campo: `${pt.nome} · ${x.campo}` }))
      );
      const a = membros.map(({ l: m }) => recente.get(m.chave)).find(Boolean);
      todos.push({
        chave: membros[0].l.chave,
        secao: l.secao,
        nome: cx.nome,
        tag: membros[0].l.tag,
        tagCor: membros[0].l.tag_cor,
        campos: membros.flatMap(({ l: m }) => m.campos),
        sazonais: sazonaisDe([cx.nome, ...membros.map(({ pt, l: m }) => pt.nome), ...membros.map(({ l: m }) => m.nome)]),
        partes: membros.map(({ pt, l: m }) => ({ nome: pt.nome, campos: m.campos })),
        conferencia: conferir(l.secao, cx.nome, membros[0].l.campos, lps),
        alteracao: a
          ? { tipo: a.tipo === "novo" ? "novo" : "alterado", quando: quando(a.detectado_em, true), mudancas }
          : undefined,
      });
      continue;
    }
    const a = recente.get(l.chave);
    const nome = nomeCorreto(l.nome);
    todos.push({
      chave: l.chave,
      secao: l.secao,
      nome,
      tag: l.tag,
      tagCor: l.tag_cor,
      campos: l.campos,
      sazonais: sazonaisDe([nome, l.nome]),
      conferencia: conferir(l.secao, nome, l.campos, lps),
      alteracao: a
        ? { tipo: a.tipo === "novo" ? "novo" : "alterado", quando: quando(a.detectado_em, true), mudancas: a.mudancas }
        : undefined,
    });
  }
  // LPs do cadastro que não têm produto na planilha do Comercial ganham card na aba do seu destino e situação
  // (ex.: LP nacional inativa → NACIONAL INATIVAS). Epic Pages (descontinuadas) e a escala de feriados ficam de fora.
  const lpsUsadas = new Set(todos.flatMap((p) => p.conferencia.lps.map((l) => l.id)));
  const todosReais = [...todos];
  const nomeLp = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const PRIORIDADE_GRUPO = ["novas", "b2c", "v4"];
  const jaTemCard = new Set<string>();
  for (const l of ((lpData as LpCompleta[] | null) ?? [])
    .filter((x) => PRIORIDADE_GRUPO.includes((x.grupo ?? "").trim().toLowerCase()))
    .sort((a, b) => PRIORIDADE_GRUPO.indexOf((a.grupo ?? "").toLowerCase()) - PRIORIDADE_GRUPO.indexOf((b.grupo ?? "").toLowerCase()))) {
    const k = nomeLp(l.nome);
    if (lpsUsadas.has(l.id) || jaTemCard.has(k)) continue;
    jaTemCard.add(k);
    const nacional = (l.destino ?? "").toLowerCase() !== "internacional";
    const secao = `${nacional ? "NACIONAL" : "INTERNACIONAL"} ${l.status_patrocinio === "ativo" ? "ATIVAS" : "INATIVAS"}`;
    const nome = nomeCorreto(l.nome);
    const local = [l.cidade, l.estado, l.pais].filter((x) => x && x !== "-").join(", ");
    const campos: ProdutoComercial["campos"] = [
      ...(local ? [{ rotulo: "Local", linhas: [{ t: local }] }] : []),
      ...(l.dominio ? [{ rotulo: "Domínio da URL", linhas: [{ t: l.dominio }] }] : []),
      ...(l.observacoes ? [{ rotulo: "Observações da LP", linhas: [{ t: l.observacoes }] }] : []),
      ...(l.url ? [{ rotulo: "Link da LP", linhas: [{ t: l.url }] }] : []),
    ];
    todos.push({
      chave: `lp|${l.id}`,
      secao,
      nome,
      tag: null,
      tagCor: null,
      campos,
      soLp: true,
      sazonais: sazonaisDe([nome, l.nome]),
      conferencia: conferir(secao, nome, campos, lps),
    });
  }

  // Sub-abas de "Condições LPs": produtos ativos, as abas da planilha (e as que só existem no cadastro de LPs) e a conferência.
  const ORDEM_SECOES = ["NACIONAL ATIVAS", "HOTÉIS EXCLUSIVOS", "INTERNACIONAL ATIVAS", "INTERNACIONAL INATIVAS", "NACIONAL INATIVAS"];
  const posicao = (s: string) => (ORDEM_SECOES.indexOf(s.toUpperCase().trim()) + 1 || ORDEM_SECOES.length + 1);
  const subAbas = [ATIVOS, ...Array.from(new Set([...secoes, ...todos.map((p) => p.secao)])).sort((a, b) => posicao(a) - posicao(b)), CONFERENCIA];
  const abas = secoes.length > 0 ? [...subAbas, CORRIDAS, EXCLUSIVAS, SAZONAL] : [];
  const primeiraComAlteracao = linhas.find((l) => recente.has(l.chave))?.secao;
  const ativa = abas.includes(abaRaw ?? "")
    ? (abaRaw as string)
    : alterados === "1" && primeiraComAlteracao
      ? primeiraComAlteracao
      : abas[0];
  const emLps = subAbas.includes(ativa);

  // "Produtos ativos": um card por produto (o mesmo hotel pode repetir ou estar em mais de uma aba).
  const ativosUnicos = mesclarDuplicados(todos.filter((p) => p.conferencia.situacao === "ativa"));
  const produtos = ativa === ATIVOS ? ativosUnicos : todos.filter((p) => p.secao === ativa);

  // LPs ativas que nenhum produto do Comercial referencia.
  const lpsAtivas = lps.filter((l) => l.status_patrocinio === "ativo");
  const lpsAtivasSemProduto = lpsAtivas
    .filter((l) => !lpsUsadas.has(l.id))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const divergentes = todosReais.filter((p) => p.conferencia.divergencia).length;

  // Busca geral: todos os produtos de todas as abas (inclusive os só do cadastro de LPs) e os hotéis dos períodos sazonais.
  const norma = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const itensBusca: ItemBusca[] = [
    ...todos.map((p) => ({
      chave: p.chave,
      nome: p.nome,
      aba: p.secao,
      etiquetas: [ROTULO_SITUACAO[p.conferencia.situacao], ...(p.soLp ? ["só no cadastro de LPs"] : []), ...(p.sazonais?.length ? p.sazonais.map((z) => z.periodoNome) : [])],
      texto: norma((p.partes ? p.partes.flatMap((x) => [x.nome, ...x.campos.flatMap((c) => c.linhas.map((l) => l.t))]) : p.campos.flatMap((c) => c.linhas.map((l) => l.t))).join(" ")).slice(0, 1500),
    })),
    ...emVigor.flatMap((per) =>
      per.hoteis.map((h) => ({ chave: "", nome: h.hotel, aba: SAZONAL, etiquetas: [per.nome, h.status.split("\n")[0].slice(0, 40)], texto: norma([h.condicao, h.observacao, h.status].join(" ")).slice(0, 600) }))
    ),
  ];

  // Corridas de vendas e condições exclusivas (planilha própria) também entram na busca.
  const condicoes = await buscarCondicoes();
  for (const [aba, grupos] of [[CORRIDAS, condicoes.dados?.corridas ?? []], [EXCLUSIVAS, condicoes.dados?.exclusivas ?? []]] as const) {
    for (const g of grupos)
      g.itens.forEach((i) =>
        itensBusca.push({ chave: "", nome: i.nome, aba, etiquetas: [g.nome], texto: norma([i.status, ...i.campos.map((c) => c.valor)].join(" ")).slice(0, 600) })
      );
  }

  // Alterações recentes por aba (para o aviso das abas).
  const alteradosPorSecao = new Map<string, number>();
  for (const l of linhas) if (recente.has(l.chave)) alteradosPorSecao.set(l.secao, (alteradosPorSecao.get(l.secao) ?? 0) + 1);
  const totalAlterados = recente.size;
  const ativosReais = ativosUnicos.length;
  const resumo = Array.from(recente.values()).slice(0, 8);

  return (
    <div className="space-y-6">
      <MarcarVisto prefixo="/comercial" />
      <PageHeader
        titulo="Comercial"
        descricao="Condições e disponibilidades de cada produto, atualizadas automaticamente a partir da planilha oficial."
        acoes={
          <Button asChild variant="outline">
            <a href={PLANILHA_URL} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-4" /> Abrir planilha
            </a>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span className="flex flex-wrap items-center gap-2">
          Última sincronização: <strong className="text-foreground">{quando(info?.sincronizado_em ?? null)}</strong>
          {info?.origem && ORIGEM[info.origem] ? (
            <>
              <Badge variant={ORIGEM[info.origem].tipo === "Manual" ? "info" : "success"}>
                {ORIGEM[info.origem].tipo}
              </Badge>
              <span>({ORIGEM[info.origem].detalhe})</span>
            </>
          ) : null}
          {info?.erro ? <span className="text-destructive">Erro: {info.erro}</span> : null}
        </span>
        {ehLideranca(usuario.role) ? <BotaoSincronizar /> : null}
      </div>

      {totalAlterados > 0 || removidos.length > 0 ? (
        <div className="space-y-2 rounded-lg border-2 border-amber-400 bg-amber-50 p-4 dark:bg-amber-950/40">
          <p className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="size-5" />
            {totalAlterados} produto(s) com condições alteradas nos últimos {DIAS_DESTAQUE} dias
            {removidos.length > 0 ? ` · ${removidos.length} removido(s) da planilha` : ""}
            <span className="ml-auto">
              {incluirVistas ? (
                <Link href="/comercial" className="text-xs font-medium underline">
                  Ocultar o que já vi
                </Link>
              ) : (
                <BotaoMarcarVisto />
              )}
            </span>
          </p>
          <ul className="space-y-1 text-sm">
            {resumo.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/comercial?aba=${encodeURIComponent(a.secao)}&alterados=1`}
                  className="hover:underline"
                >
                  <strong>{a.nome}</strong>{" "}
                  <span className="text-muted-foreground">({a.secao.toLowerCase()})</span>
                  {" — "}
                  {a.tipo === "novo"
                    ? "produto novo"
                    : `alterou: ${a.mudancas.map((m) => m.campo).join(", ")}`}
                  <span className="text-xs text-muted-foreground"> · {quando(a.detectado_em, true)}</span>
                </Link>
              </li>
            ))}
            {removidos.slice(0, 4).map((a) => (
              <li key={a.id} className="text-muted-foreground">
                <strong>{a.nome}</strong> foi removido da planilha · {quando(a.detectado_em, true)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {totalAlterados === 0 && removidos.length === 0 && (jaVistas ?? 0) > 0 && !incluirVistas ? (
        <p className="text-xs text-muted-foreground">
          Você já viu as alterações recentes.{" "}
          <Link href="/comercial?vistas=1" className="font-medium underline">
            Ver as {jaVistas} dos últimos {DIAS_DESTAQUE} dias
          </Link>
        </p>
      ) : null}

      {secoes.length === 0 ? (
        <EmptyState
          icone={Handshake}
          titulo="Planilha ainda não sincronizada"
          descricao="Rode a migration 0044 no Supabase e clique em Sincronizar agora (gerente ou líder)."
        />
      ) : (
        <>
          <BuscaGeral itens={itensBusca} />
          <nav aria-label="Abas" className="flex flex-wrap gap-1 border-b">
            {[
              { nome: "Condições LPs", destino: ATIVOS, marcada: emLps, novos: totalAlterados },
              { nome: CORRIDAS, destino: CORRIDAS, marcada: ativa === CORRIDAS, novos: 0 },
              { nome: EXCLUSIVAS, destino: EXCLUSIVAS, marcada: ativa === EXCLUSIVAS, novos: 0 },
              { nome: SAZONAL, destino: SAZONAL, marcada: ativa === SAZONAL, novos: totalSazAtualizados },
            ].map((a) => (
              <Link
                key={a.nome}
                href={`/comercial?aba=${encodeURIComponent(a.destino)}`}
                aria-current={a.marcada ? "page" : undefined}
                className={cn(
                  "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors",
                  a.marcada ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {a.nome}
                {a.novos > 0 ? <span className="rounded-full bg-amber-400 text-amber-950 px-1.5 py-0.5 text-[11px] font-semibold">{a.novos}</span> : null}
              </Link>
            ))}
          </nav>
          {emLps ? (
            <nav aria-label="Condições LPs" className="flex flex-wrap gap-1.5">
              {subAbas.map((s) => (
                <Link
                  key={s}
                  href={`/comercial?aba=${encodeURIComponent(s)}`}
                  aria-current={s === ativa ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    s === ativa ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  {s === ATIVOS || s === CONFERENCIA ? s : s.charAt(0) + s.slice(1).toLocaleLowerCase("pt-BR")}
                  {s === ATIVOS ? <span className="rounded-full bg-emerald-500 text-white px-1.5 py-0.5 text-[11px] font-semibold">{ativosReais}</span> : null}
                  {s === CONFERENCIA && divergentes > 0 ? <span className="rounded-full bg-red-500 text-white px-1.5 py-0.5 text-[11px] font-semibold">{divergentes}</span> : null}
                  {alteradosPorSecao.get(s) ? <span className="rounded-full bg-amber-400 text-amber-950 px-1.5 py-0.5 text-[11px] font-semibold">{alteradosPorSecao.get(s)}</span> : null}
                </Link>
              ))}
            </nav>
          ) : null}
          {ativa === SAZONAL ? (
            semTabelaSazonal ? (
              <EmptyState
                icone={Handshake}
                titulo="Períodos sazonais ainda não ativados"
                descricao="Rode a migration 0083 no Supabase para ativar esta aba (Black November e outras campanhas)."
              />
            ) : (
              <PeriodosSazonais periodos={periodosView} podeGerir={ehLideranca(usuario.role)} />
            )
          ) : ativa === CORRIDAS || ativa === EXCLUSIVAS ? (
            condicoes.dados ? (
              <CondicoesPainel
                key={ativa}
                hoje={ativa === CORRIDAS ? hojeSP() : undefined}
                grupos={ativa === CORRIDAS ? condicoes.dados.corridas : condicoes.dados.exclusivas}
                url={condicoesPlanilhaUrl()}
                lidoEm={quando(condicoes.dados.lidoEm)}
                vazio={ativa === CORRIDAS ? "Nenhuma corrida de vendas na planilha." : "Nenhuma condição exclusiva na planilha."}
              />
            ) : (
              <EmptyState icone={Handshake} titulo={`${ativa} indisponível`} descricao={condicoes.erro ?? ""} />
            )
          ) : ativa === CONFERENCIA ? (
            <ConferenciaPainel
              produtos={todosReais}
              lpsAtivasSemProduto={lpsAtivasSemProduto}
              totalLpsAtivas={lpsAtivas.length}
              lpsIgnoradas={((lpData as LpSistema[] | null) ?? []).length - lps.length}
            />
          ) : (
            <>
              {ativa === ATIVOS ? (
                <p className="text-sm text-muted-foreground">
                  Somente produtos cuja landing page está com patrocínio <strong>ativo</strong> no sistema (conferido
                  com Operacional &gt; Landing Pages).
                </p>
              ) : null}
              <ListaProdutos
                key={`${ativa}-${alterados ?? ""}-${abrir ?? ""}`}
                abrirInicial={abrir ?? null}
                produtos={produtos}
                somenteAlterados={alterados === "1"}
                mostrarAba={ativa === ATIVOS}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
