"use client";

import { useState, useTransition } from "react";
import { Loader2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputData } from "@/components/ui/input-data";
import { Select } from "@/components/ui/select";
import { salvarLeadsDoMes, salvarPosicaoDaBase } from "./base-leads-actions";
import { salvarMetaRD } from "./rd-ano-actions";

export interface PosicaoAtual {
  total: number;
  ativos: number;
  plano: string;
  limite_ativos: number;
}

/** Um formulário que grava e diz o resultado. */
function Formulario({ titulo, acao, children }: { titulo: string; acao: (d: FormData) => Promise<{ ok?: boolean; erro?: string }>; children: React.ReactNode }) {
  const [salvando, iniciar] = useTransition();
  const [retorno, setRetorno] = useState<{ ok?: boolean; erro?: string } | null>(null);
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        setRetorno(null);
        iniciar(async () => setRetorno(await acao(dados).catch(() => ({ erro: "Não foi possível salvar. Tente novamente." }))));
      }}
    >
      <h3 className="text-sm font-semibold">{titulo}</h3>
      {children}
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={salvando}>
          {salvando ? <Loader2 className="size-4 animate-spin" /> : null} Salvar
        </Button>
        {retorno?.erro ? <p className="text-xs text-destructive">{retorno.erro}</p> : null}
        {retorno?.ok ? <p className="text-xs text-emerald-600">Salvo.</p> : null}
      </div>
    </form>
  );
}

const Campo = ({ rotulo, children }: { rotulo: string; children: React.ReactNode }) => (
  <label className="block space-y-1 text-xs text-muted-foreground">
    <span>{rotulo}</span>
    {children}
  </label>
);

/** Atualização dos números da base: fica recolhida até a liderança pedir. */
export function EditarBaseLeads({ meses, hoje, atual, comMeses }: { meses: { valor: string; rotulo: string }[]; hoje: string; atual: PosicaoAtual | null; comMeses: boolean }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="space-y-3">
      <Button type="button" variant="outline" size="sm" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}>
        <Pencil className="size-4" /> {aberto ? "Fechar atualização" : "Atualizar números da base"}
      </Button>
      {aberto ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {comMeses ? (
            <Formulario titulo="Novos leads de um mês" acao={salvarLeadsDoMes}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Mês">
                  <Select name="mes" defaultValue={meses[1]?.valor ?? meses[0].valor} aria-label="Mês" className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                    {meses.map((m) => (
                      <option key={m.valor} value={m.valor}>
                        {m.rotulo}
                      </option>
                    ))}
                  </Select>
                </Campo>
                <Campo rotulo="Novos leads">
                  <Input name="novos" inputMode="numeric" placeholder="Ex.: 9.911" required className="h-9" />
                </Campo>
              </div>
              <p className="text-xs text-muted-foreground">Se o mês já tiver um número, ele é substituído.</p>
            </Formulario>
          ) : null}
          <Formulario titulo="Tamanho da base e franquia" acao={salvarPosicaoDaBase}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Data dos números">
                <InputData name="referencia" defaultValue={hoje} required className="h-9 w-full" />
              </Campo>
              <Campo rotulo="Plano">
                <Input name="plano" defaultValue={atual?.plano ?? ""} required className="h-9" />
              </Campo>
              <Campo rotulo="Total de leads na base">
                <Input name="total" inputMode="numeric" defaultValue={atual?.total ?? ""} required className="h-9" />
              </Campo>
              <Campo rotulo="Leads ativos">
                <Input name="ativos" inputMode="numeric" defaultValue={atual?.ativos ?? ""} required className="h-9" />
              </Campo>
              <Campo rotulo="Limite de ativos do plano">
                <Input name="limite" inputMode="numeric" defaultValue={atual?.limite_ativos ?? ""} required className="h-9" />
              </Campo>
            </div>
          </Formulario>
        </div>
      ) : null}
    </div>
  );
}

/** Meta e projeção de referência. "Refazer" recomeça a projeção na posição e no ritmo de agora. */
export function EditarMeta({
  alvo,
  atual,
  base,
  ritmoDaBase,
  ritmoAtual,
}: {
  alvo: number;
  atual: { referencia: string; ativos: number };
  base: { referencia: string; ativos: number } | null;
  ritmoDaBase: number;
  ritmoAtual: number;
}) {
  const [aberto, setAberto] = useState(false);
  const [refazer, setRefazer] = useState(false);
  const partida = refazer || !base ? atual : base;
  return (
    <div className="space-y-3">
      <Button type="button" variant="outline" size="sm" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}>
        <Pencil className="size-4" /> {aberto ? "Fechar meta" : "Ajustar meta e projeção"}
      </Button>
      {aberto ? (
        <Formulario titulo="Meta de leads ativos" acao={salvarMetaRD}>
          <input type="hidden" name="base_referencia" value={partida.referencia} />
          <input type="hidden" name="base_ativos" value={partida.ativos} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Meta (leads ativos)">
              <Input name="alvo" inputMode="numeric" defaultValue={alvo} required className="h-9" />
            </Campo>
            <Campo rotulo="Ritmo previsto por mês">
              <Input key={refazer ? "novo" : "base"} name="ritmo" inputMode="numeric" defaultValue={refazer || !base ? ritmoAtual : ritmoDaBase} required className="h-9" />
            </Campo>
          </div>
          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={refazer} onChange={(e) => setRefazer(e.target.checked)} className="mt-0.5" />
            <span>Refazer a projeção de referência a partir da posição mais recente (o acompanhamento recomeça dali).</span>
          </label>
        </Formulario>
      ) : null}
    </div>
  );
}

/** Atualização do dia: só o número de leads ativos que o RD mostra; o resto é preenchido pelo painel. */
export function AtualizarAtivos({ hoje, total, atual, desatualizado, quando }: { hoje: string; total: number; atual: PosicaoAtual; desatualizado: boolean; quando: string }) {
  const [salvando, iniciar] = useTransition();
  const [retorno, setRetorno] = useState<{ ok?: boolean; erro?: string } | null>(null);
  return (
    <form
      className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm ${desatualizado ? "border-amber-400/60 bg-amber-500/10" : "bg-card"}`}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const dados = new FormData(form);
        setRetorno(null);
        iniciar(async () => {
          const r = await salvarPosicaoDaBase(dados).catch(() => ({ erro: "Não foi possível salvar. Tente novamente." }));
          setRetorno(r);
          if (!("erro" in r) || !r.erro) form.reset();
        });
      }}
    >
      <input type="hidden" name="referencia" value={hoje} />
      <input type="hidden" name="total" value={total} />
      <input type="hidden" name="plano" value={atual.plano} />
      <input type="hidden" name="limite" value={atual.limite_ativos} />
      <label htmlFor="ativos-hoje" className="font-medium">
        {desatualizado ? `Ativos informados ${quando}. Qual é o número de hoje?` : "Ativos de hoje já informados. Corrigir:"}
      </label>
      <Input id="ativos-hoje" name="ativos" inputMode="numeric" placeholder="Leads ativos no RD" required className="h-9 w-44" />
      <Button type="submit" size="sm" disabled={salvando}>
        {salvando ? <Loader2 className="size-4 animate-spin" /> : null} Salvar
      </Button>
      {retorno?.erro ? <span className="text-xs text-destructive">{retorno.erro}</span> : null}
      {retorno?.ok ? <span className="text-xs text-emerald-600">Salvo.</span> : null}
    </form>
  );
}
