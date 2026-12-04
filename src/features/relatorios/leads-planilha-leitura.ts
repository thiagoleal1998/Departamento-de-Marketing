// Leitura da tabela dinâmica de leads (mês × ano) exportada como CSV. Só funções puras.

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export interface LeadsDaPlanilha {
  anos: number[];
  /** Para cada ano, 12 posições (janeiro a dezembro); nulo = célula vazia. */
  porAno: Record<number, (number | null)[]>;
  /** Contatos de antes de 2018 (na planilha, a coluna sem ano com a nota "Menor que 2018"). */
  antesDe2018: number;
  /** Total geral da tabela. */
  total: number;
}

function linhasCsv(texto: string): string[][] {
  return texto
    .split(/\r?\n/)
    .filter((l) => l.length > 0)
    .map((l) => Array.from(l.matchAll(/("(?:[^"]|"")*"|[^,]*)(,|$)/g), (m) => m[1].replace(/^"|"$/g, "").replace(/""/g, '"').trim()));
}

const inteiro = (v: string | undefined) => {
  const t = (v ?? "").replace(/\./g, "");
  return /^\d+$/.test(t) ? Number(t) : null;
};

/**
 * Espera a linha de anos ("Data da prim - Mês", 2018, 2019…), uma linha por mês (jan. a dez.) e "Total geral".
 * Se o formato mudar ou as somas não fecharem, dá erro: melhor avisar do que mostrar número errado.
 */
export function lerTabelaDeLeads(csv: string): LeadsDaPlanilha {
  const linhas = linhasCsv(csv);
  const ehAno = (c: string) => /^20\d\d$/.test(c);
  const iAnos = linhas.findIndex((l) => l.filter(ehAno).length >= 2);
  if (iAnos < 0) throw new Error("não encontrei a linha com os anos");
  const cabecalho = linhas[iAnos];
  const colunas = cabecalho.map((c, i) => (ehAno(c) ? { ano: Number(c), i } : null)).filter((x): x is { ano: number; i: number } => !!x);
  const iTotal = cabecalho.findIndex((c) => /total geral/i.test(c));

  const porAno: Record<number, (number | null)[]> = {};
  for (const c of colunas) porAno[c.ano] = Array<number | null>(12).fill(null);
  let achados = 0;
  let antesDe2018 = 0;
  let total = 0;
  let totais: string[] | null = null;
  for (const l of linhas.slice(iAnos + 1)) {
    const rotulo = (l[0] ?? "").toLowerCase().replace(".", "");
    const mes = MESES.indexOf(rotulo);
    if (mes >= 0) {
      achados++;
      for (const c of colunas) porAno[c.ano][mes] = inteiro(l[c.i]);
    } else if (rotulo === "total geral") {
      totais = l;
      total = iTotal >= 0 ? inteiro(l[iTotal]) ?? 0 : 0;
      break;
    } else if (rotulo === "" && iTotal >= 0) {
      antesDe2018 += inteiro(l[iTotal]) ?? 0;
    }
  }
  if (achados !== 12 || !totais) throw new Error("a tabela não tem os 12 meses e o total geral");
  for (const c of colunas) {
    const soma = porAno[c.ano].reduce<number>((t, v) => t + (v ?? 0), 0);
    if (soma !== (inteiro(totais[c.i]) ?? 0)) throw new Error(`a soma de ${c.ano} não bate com o total da planilha`);
  }
  // O total geral tem de ser a soma dos anos mais os anteriores a 2018.
  const somaGeral = Object.values(porAno).reduce((t, ms) => t + ms.reduce<number>((s, v) => s + (v ?? 0), 0), antesDe2018);
  if (somaGeral !== total) throw new Error("o total geral não bate com a soma da tabela");
  return { anos: colunas.map((c) => c.ano).sort((a, b) => a - b), porAno, antesDe2018, total };
}
