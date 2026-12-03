import { criarClienteAdmin, servicoDisponivel } from "@/lib/supabase/admin";
import { hojeSP } from "@/features/divulgacao/tipos";
import { AusentesHojeCliente, type Ausente, type MotivoAusencia } from "./ausentes-hoje-cliente";
import { proximoDiaUtil, textoPeriodo, textoRetorno } from "./tipos";

interface Periodo {
  profile_id: string;
  inicio: string;
  fim: string;
  retorno?: string | null;
}

/**
 * Selo da barra superior, para toda a equipe: quem está ausente hoje por férias e/ou folga.
 * Lê com a chave de serviço (a RLS das folgas só deixa cada um ver as suas), por isso as colunas são escolhidas aqui:
 * só pessoa e período. Justificativa, autorizações e o tipo da folga nunca são lidos.
 */
export async function AusentesHoje() {
  if (!servicoDisponivel()) return null;
  const hoje = hojeSP();
  const admin = criarClienteAdmin();

  const hojeEm = (tabela: "ferias" | "folgas", colunas: string) => admin.from(tabela).select(colunas).lte("inicio", hoje).gte("fim", hoje);
  const [feriasR, folgasComRetorno, pessoasR, extrasR] = await Promise.all([
    hojeEm("ferias", "profile_id, inicio, fim"),
    hojeEm("folgas", "profile_id, inicio, fim, retorno"),
    admin.from("profiles").select("id, nome, avatar_url").eq("ativo", true),
    admin.from("feriados_extras").select("data").gte("data", hoje),
  ]);
  // Sem a migration 0091 não existe "retorno"; sem a 0090 não existe a tabela de folgas (mostra só as férias).
  const folgasR = folgasComRetorno.error ? await hojeEm("folgas", "profile_id, inicio, fim") : folgasComRetorno;

  const extras = ((extrasR.data as { data: string }[] | null) ?? []).map((e) => e.data);
  const pessoas = new Map(((pessoasR.data as { id: string; nome: string; avatar_url: string | null }[] | null) ?? []).map((p) => [p.id, p]));
  const ausentes = new Map<string, Ausente>();

  const juntar = (linhas: unknown, tipo: MotivoAusencia["tipo"]) => {
    for (const l of (linhas as Periodo[] | null) ?? []) {
      const pessoa = pessoas.get(l.profile_id);
      if (!pessoa) continue;
      const retorno = tipo === "ferias" ? proximoDiaUtil(l.fim, extras) : l.retorno ?? null;
      const atual = ausentes.get(pessoa.id) ?? { id: pessoa.id, nome: pessoa.nome, avatar_url: pessoa.avatar_url, motivos: [] };
      atual.motivos.push({ tipo, periodo: textoPeriodo(l), volta: retorno ? textoRetorno({ fim: l.fim, retorno }) : null });
      ausentes.set(pessoa.id, atual);
    }
  };
  juntar(feriasR.data, "ferias");
  juntar(folgasR.data, "folga");

  if (ausentes.size === 0) return null;
  const lista = Array.from(ausentes.values()).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return <AusentesHojeCliente ausentes={lista} />;
}
