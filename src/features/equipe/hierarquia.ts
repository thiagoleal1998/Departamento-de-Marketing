// Ordem das pessoas pela hierarquia do cargo (contatos públicos e Gestão > Equipe).
const ORDEM_PAPEL: Record<string, number> = { gerente: 0, lider: 1, colaborador: 2 };

/** Posição do cargo na hierarquia (menor = mais alto). Cargo não reconhecido cai no meio, pelo papel no sistema. */
const HIERARQUIA: [RegExp, number][] = [
  [/diretor/, 0],
  [/gerente/, 1],
  [/coordenador/, 2],
  [/supervisor/, 3],
  [/lider/, 3.5],
  [/analista/, 4],
  [/assistente/, 5],
  [/auxiliar/, 6],
  [/estagiari|trainee/, 7],
];
const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export function posicaoDoCargo(cargo: string | null, papel: string): number {
  const c = semAcento(cargo ?? "");
  const achou = HIERARQUIA.find(([re]) => re.test(c));
  return achou ? achou[1] : 4.5 + (ORDEM_PAPEL[papel] ?? 9) / 100;
}
