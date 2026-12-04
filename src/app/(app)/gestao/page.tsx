import { redirect } from "next/navigation";

/** Gestão abre na primeira aba: a Equipe. */
export default function GestaoPage() {
  redirect("/gestao/equipe");
}
