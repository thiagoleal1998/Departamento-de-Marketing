import * as XLSX from "xlsx";

/** Leitura da planilha de condições exclusivas e corridas de vendas (funções puras). */
export interface ItemCondicao {
  nome: string;
  campos: { rotulo: string; valor: string }[];
  status: string;
}

export interface GrupoCondicao {
  /** Nome da aba na planilha. */
  nome: string;
  itens: ItemCondicao[];
}

export interface Condicoes {
  /** Abas "Campanhas". */
  corridas: GrupoCondicao[];
  /** Demais abas visíveis (MKP diferenciado, Bancos de diárias…). */
  exclusivas: GrupoCondicao[];
}

const semAcento = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();

const limpa = (v: string) =>
  v
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

const ROTULOS: Record<string, string> = {
  condicao: "Condição",
  validade: "Validade",
  observacao: "Observação",
  bw: "Período de vendas (BW)",
  tw: "Período de hospedagem (TW)",
  premio: "Prêmio",
  vencedor: "Vencedor",
};

/** Uma aba: acha o cabeçalho (PRODUTO ou HOTEL) e devolve um item por linha. Linhas e colunas ocultas não entram. */
export function lerGrupo(ws: XLSX.WorkSheet): ItemCondicao[] {
  if (!ws["!ref"]) return [];
  const area = XLSX.utils.decode_range(ws["!ref"]);
  const linhaOculta = (r: number) => !!ws["!rows"]?.[r]?.hidden;
  const colunaOculta = (c: number) => !!ws["!cols"]?.[c]?.hidden;
  const texto = (r: number, c: number) => {
    const cel = ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined;
    return cel ? limpa(String(cel.w ?? cel.v ?? "")) : "";
  };

  let cab = -1;
  for (let r = area.s.r; r <= area.e.r && cab < 0; r++)
    for (let c = area.s.c; c <= area.e.c; c++)
      if (["produto", "hotel"].includes(semAcento(texto(r, c)))) cab = r;
  if (cab < 0) return [];

  // Coluna sem título continua a anterior (o cabeçalho "CONDIÇÃO" ocupa duas colunas).
  const colunas: { titulo: string; cols: number[] }[] = [];
  for (let c = area.s.c; c <= area.e.c; c++) {
    const titulo = texto(cab, c);
    if (titulo) colunas.push({ titulo, cols: [c] });
    else colunas[colunas.length - 1]?.cols.push(c);
  }

  const itens: ItemCondicao[] = [];
  for (let r = cab + 1; r <= area.e.r; r++) {
    if (linhaOculta(r)) continue;
    let nome = "";
    let status = "";
    const campos: ItemCondicao["campos"] = [];
    for (const col of colunas) {
      const chave = semAcento(col.titulo);
      const partes = col.cols.filter((c) => !colunaOculta(c)).map((c) => texto(r, c)).filter((v) => v && v !== "-");
      const valor = Array.from(new Set(partes)).join("\n");
      if (!valor) continue;
      if (chave === "produto" || chave === "hotel") nome = valor.replace(/\n-+\n/g, " · ").replace(/\n/g, " · ");
      else if (chave === "status") status = valor.replace(/\n/g, " ");
      else campos.push({ rotulo: ROTULOS[chave] ?? col.titulo, valor });
    }
    if (nome) itens.push({ nome, status, campos });
    // Linha sem nome é continuação do item de cima.
    else if (itens.length > 0) itens[itens.length - 1].campos.push(...campos);
  }
  return itens;
}

export function lerCondicoes(arquivo: Buffer): Condicoes {
  const wb = XLSX.read(arquivo, { type: "buffer", cellStyles: true });
  const out: Condicoes = { corridas: [], exclusivas: [] };
  wb.SheetNames.forEach((nome, i) => {
    if (wb.Workbook?.Sheets?.[i]?.Hidden) return;
    const itens = lerGrupo(wb.Sheets[nome]);
    const grupo = { nome: nome.trim(), itens };
    if (/^(campanhas|corrida)/.test(semAcento(nome))) out.corridas.push(grupo);
    else out.exclusivas.push(grupo);
  });
  return out;
}

export type SituacaoCondicao = "ativa" | "programada" | "finalizada" | "outra";

export function situacaoCondicao(status: string): SituacaoCondicao {
  const n = semAcento(status);
  if (/finaliz|encerrad|inativ/.test(n)) return "finalizada";
  if (/a partir/.test(n)) return "programada";
  if (/ativ/.test(n)) return "ativa";
  return "outra";
}
