-- =====================================================================
-- 0100 — Relatórios: base de leads do RD Station (números informados pela liderança).
-- Só a liderança lê e grava. Pode rodar mais de uma vez (não sobrescreve o que já foi editado).
-- =====================================================================

-- Novos leads por mês (`mes` = primeiro dia do mês).
create table if not exists rd_leads_mensais (
  mes date primary key check (extract(day from mes) = 1),
  novos integer not null check (novos >= 0),
  atualizado_em timestamptz not null default now()
);

-- Retratos da base em uma data (o mais recente é o que aparece).
create table if not exists rd_base_posicoes (
  referencia date primary key,
  total integer not null check (total >= 0),
  ativos integer not null check (ativos >= 0),
  plano text not null,
  limite_ativos integer not null check (limite_ativos > 0),
  atualizado_em timestamptz not null default now()
);

alter table rd_leads_mensais enable row level security;
drop policy if exists "rd_leads_mensais_lideranca" on rd_leads_mensais;
create policy "rd_leads_mensais_lideranca" on rd_leads_mensais for all using (public.eh_lideranca()) with check (public.eh_lideranca());

alter table rd_base_posicoes enable row level security;
drop policy if exists "rd_base_posicoes_lideranca" on rd_base_posicoes;
create policy "rd_base_posicoes_lideranca" on rd_base_posicoes for all using (public.eh_lideranca()) with check (public.eh_lideranca());

-- Números informados em 03/12/2026.
insert into rd_leads_mensais (mes, novos) values
  ('2026-09-01', 8276),
  ('2026-10-01', 10708),
  ('2026-11-01', 9911)
on conflict (mes) do nothing;

insert into rd_base_posicoes (referencia, total, ativos, plano, limite_ativos) values
  ('2026-12-03', 301609, 248869, 'Advanced', 250000)
on conflict (referencia) do nothing;
