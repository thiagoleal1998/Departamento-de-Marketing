import * as XLSX from "xlsx";

/** Planilha "Calendário treinamento online - Agências" (precisa continuar compartilhada por link para leitura). */
const PLANILHA_ID = "1NIS3gUwt1VkXHmOpE-dmSTTji2vCCtI8ptUX_NvZAy4";
export const URL_TREINAMENTOS = `https://docs.google.com/spreadsheets/d/${PLANILHA_ID}/export?format=xlsx`;
/** Marca, na coluna `notion_id` (sem uso depois da importação), os itens que vêm desta planilha. */
export const PREFIXO = "treino-inter:";
export const TIPO_TREINAMENTO = "Treinamento Agentes";

export interface LinhaTreinamento {
  chave: string;
  nome: string;
  dia: number;
  mes: number;
  /** Só quando a célula mostra o ano. */
  ano: number | null;
  ocorrido: boolean;
  cancelado: boolean;
  palavras: string[];
}

export interface ItemExistente {
  id: string;
  notion_id: string | null;
  nome: string;
  data: string | null;
  status: string;
  tipo: string | null;
}

export interface Plano {
  novos: { notion_id: string; nome: string; data: string; status: string }[];
  mudancas: { id: string; campos: { notion_id?: string; nome?: string; data?: string; status?: string } }[];
}

const sem = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const slug = (t: string) => sem(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const palavrasDe = (t: string) => slug(t).split("-").filter((p) => p.length >= 3);

/**
 * Lê o texto que aparece na célula (dd/mm), nunca o valor interno: a planilha guarda algumas datas com dia e mês
 * trocados (a célula mostra "10/11" mas o valor é 11 de outubro).
 */
function lerData(v: unknown): { dia: number; mes: number; ano: number | null } | null {
  const m = String(v ?? "").trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/);
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return null;
  return { dia, mes, ano: m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : null };
}

/** Lê as colunas DATA, Destino, Produto e Observações. Linhas ocultas ficam de fora. */
export function lerTreinamentos(arquivo: Buffer): LinhaTreinamento[] {
  const wb = XLSX.read(arquivo, { cellStyles: true, cellNF: true });
  const saida: LinhaTreinamento[] = [];
  const vistos = new Map<string, number>();

  for (const [n, aba] of wb.SheetNames.entries()) {
    const ws = wb.Sheets[aba];
    if (!ws?.["!ref"] || wb.Workbook?.Sheets?.[n]?.Hidden) continue;
    const linhas = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: "", blankrows: true });
    const h = linhas.findIndex((l) => l.some((c) => sem(String(c)) === "data") && l.some((c) => sem(String(c)) === "destino"));
    if (h < 0) continue;
    const cab = linhas[h].map((c) => sem(String(c)));
    const col = { data: cab.indexOf("data"), destino: cab.indexOf("destino"), produto: cab.indexOf("produto"), obs: cab.findIndex((c) => c.startsWith("observ")) };
    const inicio = XLSX.utils.decode_range(ws["!ref"]).s.r;

    for (let r = h + 1; r < linhas.length; r++) {
      if (ws["!rows"]?.[r + inicio]?.hidden) continue;
      const texto = (i: number) => (i >= 0 ? String(linhas[r][i] ?? "").trim() : "");
      const data = lerData(linhas[r][col.data]);
      const destino = texto(col.destino);
      const produto = texto(col.produto);
      if (!data || (!destino && !produto)) continue;
      const obs = sem(texto(col.obs));
      const base = slug(`${destino} ${produto}`);
      const vez = (vistos.get(base) ?? 0) + 1;
      vistos.set(base, vez);
      saida.push({
        chave: `${PREFIXO}${base}:${vez}`,
        nome: [destino, produto].filter(Boolean).join(" - ").slice(0, 300),
        ...data,
        ocorrido: obs.startsWith("ocorrid") || obs.startsWith("realizad") || obs.startsWith("concluid"),
        cancelado: obs.startsWith("cancel"),
        palavras: palavrasDe(`${destino} ${produto}`),
      });
    }
  }
  return saida;
}

const iso = (a: number, m: number, d: number) => `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const distancia = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b));

/** A planilha traz só dia e mês: escolhe o ano mais próximo de uma data de referência. */
const anoMaisProximo = (l: LinhaTreinamento, ref: string) =>
  [-1, 0, 1].map((n) => iso(Number(ref.slice(0, 4)) + n, l.mes, l.dia)).sort((a, b) => distancia(a, ref) - distancia(b, ref))[0];

function dataDeItemNovo(l: LinhaTreinamento, hoje: string): string {
  if (l.ano) return iso(l.ano, l.mes, l.dia);
  const ano = Number(hoje.slice(0, 4));
  // O que já ocorreu é a última vez no passado; o que está por vir, a próxima (tolerando atraso de 60 dias na planilha).
  if (l.ocorrido) return [iso(ano, l.mes, l.dia), iso(ano - 1, l.mes, l.dia)].find((d) => d <= hoje) ?? iso(ano - 1, l.mes, l.dia);
  const limite = new Date(Date.parse(hoje) - 60 * 86_400_000).toISOString().slice(0, 10);
  return [ano - 1, ano, ano + 1].map((a) => iso(a, l.mes, l.dia)).find((d) => d >= limite)!;
}

/**
 * Compara a planilha com o calendário. A planilha manda na data e no "Ocorrido"; nome, responsáveis, lembretes e
 * canais ajustados no painel não são sobrescritos. Nada é excluído.
 */
export function planejar(linhas: LinhaTreinamento[], existentes: ItemExistente[], hoje: string): Plano {
  const plano: Plano = { novos: [], mudancas: [] };
  const porChave = new Map(existentes.filter((e) => e.notion_id).map((e) => [e.notion_id!, e]));
  const atuais = new Set(linhas.map((l) => l.chave));
  const usados = new Set<string>();

  for (const l of linhas) {
    const ligado = porChave.get(l.chave);
    if (ligado) {
      const campos: Plano["mudancas"][number]["campos"] = {};
      const mesmoDia = ligado.data && Number(ligado.data.slice(8, 10)) === l.dia && Number(ligado.data.slice(5, 7)) === l.mes;
      if (!mesmoDia) campos.data = l.ano ? iso(l.ano, l.mes, l.dia) : anoMaisProximo(l, ligado.data ?? hoje);
      if (l.ocorrido && ligado.status !== "Concluído") campos.status = "Concluído";
      if (Object.keys(campos).length) plano.mudancas.push({ id: ligado.id, campos });
      continue;
    }

    const data = dataDeItemNovo(l, hoje);
    const mesmaData = existentes.filter((e) => e.data === data && !usados.has(e.id));
    // Linha renomeada na planilha: o item antigo desta planilha, na mesma data, passa a ter o nome novo.
    const renomeado = mesmaData.find((e) => e.notion_id?.startsWith(PREFIXO) && !atuais.has(e.notion_id));
    // Treinamento já lançado à mão no painel: é ligado à planilha em vez de duplicado.
    const manual = mesmaData.find((e) => !e.notion_id && e.tipo === TIPO_TREINAMENTO && palavrasDe(e.nome).some((p) => l.palavras.includes(p)));
    const adotado = renomeado ?? manual;
    if (adotado) {
      usados.add(adotado.id);
      plano.mudancas.push({
        id: adotado.id,
        campos: { notion_id: l.chave, ...(renomeado ? { nome: l.nome } : {}), ...(l.ocorrido && adotado.status !== "Concluído" ? { status: "Concluído" } : {}) },
      });
      continue;
    }
    if (l.cancelado) continue;
    plano.novos.push({ notion_id: l.chave, nome: l.nome, data, status: l.ocorrido ? "Concluído" : "Agendado" });
  }
  return plano;
}
