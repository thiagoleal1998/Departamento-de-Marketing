import { criarClienteBrowser } from "@/lib/supabase/client";
import { prepararEnvioAnexo, registrarAnexo } from "./anexos-actions";
import { BUCKET_ANEXOS, MAX_BYTES_ANEXO } from "./anexos-tipos";

export const TIPOS_PROVA_PARADA = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"];

export function erroDaProva(f: File): string | null {
  if (!TIPOS_PROVA_PARADA.includes(f.type)) return "A prova precisa ser uma imagem (PNG, JPG, WebP, GIF) ou PDF.";
  if (f.size > MAX_BYTES_ANEXO) return "A prova pode ter no máximo 20 MB.";
  return null;
}

/** Guarda a prova nos anexos do card, com o status no nome. Devolve a mensagem de erro, se houver. */
export async function enviarProva(tarefaId: string, arquivo: File, rotuloStatus: string): Promise<string | null> {
  const falha = "O status foi salvo, mas a prova não foi anexada. Anexe o arquivo em “Anexos” no card.";
  try {
    const nome = `Prova - ${rotuloStatus} - ${arquivo.name}`;
    const prep = await prepararEnvioAnexo(tarefaId, nome, arquivo.type, arquivo.size);
    if (prep.erro || !prep.caminho || !prep.token) return falha;
    const { error } = await criarClienteBrowser().storage.from(BUCKET_ANEXOS).uploadToSignedUrl(prep.caminho, prep.token, arquivo, { contentType: arquivo.type });
    if (error) return falha;
    const r = await registrarAnexo(tarefaId, { caminho: prep.caminho, nome, tipo: arquivo.type, tamanho: arquivo.size });
    return r.erro ? falha : null;
  } catch {
    return falha;
  }
}
