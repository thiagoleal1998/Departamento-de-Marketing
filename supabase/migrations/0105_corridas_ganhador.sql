-- =====================================================================
-- 0105 — Comercial: corrida de vendas encerrada gera o card "divulgar o
-- ganhador". Esta tabela guarda o que já foi avisado, para não repetir.
-- Leitura: usuários autenticados. Escrita: só o servidor (service role).
-- Pode rodar mais de uma vez.
-- =====================================================================

create table if not exists comercial_corridas_avisos (
  chave text primary key,            -- hotel + período
  hotel text not null,
  fim date not null,
  tarefa_id uuid references tarefas (id) on delete set null,
  criado_em timestamptz not null default now()
);

alter table comercial_corridas_avisos enable row level security;

drop policy if exists "comercial_corridas_avisos_select" on comercial_corridas_avisos;
create policy "comercial_corridas_avisos_select" on comercial_corridas_avisos
  for select using (auth.uid() is not null);
