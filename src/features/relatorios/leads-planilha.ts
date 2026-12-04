import "server-only";
import { cache } from "react";
import { lerTabelaDeLeads, type LeadsDaPlanilha } from "./leads-planilha-leitura";

/**
 * Tabela de leads por mês e ano, direto da planilha. Pede SOMENTE a faixa da tabela dinâmica (colunas F em diante):
 * as colunas A a D têm dados pessoais dos leads e nunca são baixadas. O endereço fica só em variável de ambiente
 * (o repositório é público).
 */
const FAIXA = "F1:Z40";

export type ResultadoPlanilha = { dados: LeadsDaPlanilha; lidaEm: string } | { erro: string };

/** Lida a cada abertura da tela (são poucos bytes); `cache` evita ler duas vezes no mesmo carregamento. */
export const leadsDaPlanilha = cache(async (): Promise<ResultadoPlanilha> => {
  const id = process.env.LEADS_PLANILHA_ID;
  const aba = process.env.LEADS_PLANILHA_ABA;
  if (!id || !aba) return { erro: "A planilha de leads ainda não está configurada." };
  try {
    const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/export?format=csv&gid=${encodeURIComponent(aba)}&range=${FAIXA}`;
    const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    // Sem acesso por link, o Google responde com a tela de login (HTML), não com o CSV.
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("text/csv")) return { erro: "A planilha de leads não está acessível para o painel (confira o compartilhamento)." };
    return { dados: lerTabelaDeLeads(await r.text()), lidaEm: new Date().toISOString() };
  } catch (e) {
    console.error("[leads planilha]", e instanceof Error ? e.message : e);
    return { erro: "Não foi possível ler a planilha de leads agora." };
  }
});
