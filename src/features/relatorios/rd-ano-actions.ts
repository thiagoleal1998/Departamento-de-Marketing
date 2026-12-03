"use server";

import { revalidatePath } from "next/cache";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { buscarAutomacaoRD, buscarFunilMensalRD } from "@/lib/rd";
import { hojeSP, somarDias } from "@/features/divulgacao/tipos";
import { sincronizarEmailsRD } from "./rd-sync";
import { fimDoMes } from "./projecao";

type Resultado = { ok?: boolean; erro?: string };

const SEM_TABELA = ["42P01", "PGRST205"];

async function exigirLideranca() {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, erro: "Sessão expirada. Entre novamente." };
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const papel = (data as { role: string } | null)?.role;
  return { supabase, erro: papel === "gerente" || papel === "lider" ? null : "Só a liderança acessa os dados do RD Station." };
}

const mensagem = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível buscar no RD Station.");
const falhaGravar = (codigo?: string) => (SEM_TABELA.includes(codigo ?? "") ? "Rode a migration 0101 no Supabase antes de buscar o histórico." : "Não foi possível gravar o que veio do RD.");

/** Busca no RD um mês inteiro: e-mails de campanha (guardados um a um) e as somas das automações. */
export async function importarMesRD(mes: string): Promise<Resultado> {
  const l = await exigirLideranca();
  if (l.erro) return { erro: l.erro };
  const ontem = somarDias(hojeSP(), -1);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes) || mes < "2022-06" || `${mes}-01` > ontem) return { erro: "Mês inválido." };
  const de = `${mes}-01`;
  const fim = fimDoMes(mes);
  const ate = fim > ontem ? ontem : fim;

  const admin = criarClienteAdmin();
  // Confere a tabela antes de gastar consultas do RD (o limite é por hora).
  const teste = await admin.from("rd_mensal_api").select("mes").limit(1);
  if (teste.error) return { erro: falhaGravar(teste.error.code) };
  try {
    await sincronizarEmailsRD(de, ate);
    const a = await buscarAutomacaoRD(de, ate);
    const { error } = await admin.from("rd_mensal_api").upsert({
      mes: de,
      auto_descadastros: a.descadastros,
      auto_spam: a.spam,
      auto_rejeitados: a.rejeitados,
      completo: fim <= ontem,
      atualizado_em: new Date().toISOString(),
    });
    if (error) return { erro: falhaGravar(error.code) };
    revalidatePath("/relatorios");
    return { ok: true };
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

/** Busca o funil mensal do ano (uma consulta só). */
export async function importarFunilRD(ano: number): Promise<Resultado> {
  const l = await exigirLideranca();
  if (l.erro) return { erro: l.erro };
  const ontem = somarDias(hojeSP(), -1);
  const de = `${ano}-01-01`;
  if (!Number.isInteger(ano) || ano < 2023 || de > ontem) return { erro: "Ano inválido." };
  const ate = `${ano}-12-31` > ontem ? ontem : `${ano}-12-31`;
  try {
    const funil = await buscarFunilMensalRD(de, ate);
    if (funil.length === 0) return { erro: "O RD não devolveu dados de funil para o período." };
    const { error } = await criarClienteAdmin()
      .from("rd_mensal_api")
      .upsert(funil.map((f) => ({ mes: `${f.mes}-01`, funil_contatos: f.contatos, atualizado_em: new Date().toISOString() })));
    if (error) return { erro: falhaGravar(error.code) };
    revalidatePath("/relatorios");
    return { ok: true };
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

/** Meta de ativos; "refazer" recomeça a projeção de referência na posição e no ritmo atuais. */
export async function salvarMetaRD(dados: FormData): Promise<Resultado> {
  const l = await exigirLideranca();
  if (l.erro) return { erro: l.erro };
  const alvo = Number(String(dados.get("alvo") ?? "").replace(/\./g, ""));
  const ritmo = Number(String(dados.get("ritmo") ?? "").replace(/\./g, ""));
  const referencia = String(dados.get("base_referencia") ?? "");
  const ativos = Number(dados.get("base_ativos"));
  if (!Number.isInteger(alvo) || alvo <= 0 || alvo > 100_000_000) return { erro: "Informe a meta de leads ativos (só números)." };
  if (!Number.isInteger(ritmo) || Math.abs(ritmo) > 10_000_000) return { erro: "Informe o ritmo mensal previsto (só números)." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(referencia) || !Number.isInteger(ativos) || ativos < 0) return { erro: "Não há posição da base para servir de partida." };

  const { error } = await l.supabase
    .from("rd_meta")
    .upsert({ id: 1, alvo_ativos: alvo, ritmo_mensal: ritmo, base_referencia: referencia, base_ativos: ativos, atualizado_em: new Date().toISOString() });
  if (error) return { erro: SEM_TABELA.includes(error.code ?? "") ? "Rode a migration 0101 no Supabase para gravar a meta." : "Não foi possível salvar a meta." };
  revalidatePath("/relatorios");
  return { ok: true };
}
