-- =====================================================================
-- 0106 — Antecipação: o que já foi avisado ou já gerou card automático
-- (eventos, famtours, treinamentos, feriados, #TMJLV…), para não repetir.
-- Leitura: usuários autenticados. Escrita: só o servidor (service role).
-- Pode rodar mais de uma vez.
-- =====================================================================

create table if not exists avisos_automaticos (
  chave text primary key,
  tarefa_id uuid references tarefas (id) on delete set null,
  criado_em timestamptz not null default now()
);

alter table avisos_automaticos enable row level security;

drop policy if exists "avisos_automaticos_select" on avisos_automaticos;
create policy "avisos_automaticos_select" on avisos_automaticos
  for select using (auth.uid() is not null);
