-- =====================================================================
-- 0101 — Relatórios: histórico mensal do RD Station e meta de leads ativos.
-- Só a liderança lê. Pode rodar mais de uma vez.
-- =====================================================================

-- O que vem da API do RD, por mês (`mes` = primeiro dia). Gravado só pelo servidor.
create table if not exists rd_mensal_api (
  mes date primary key check (extract(day from mes) = 1),
  funil_contatos integer,
  auto_descadastros integer,
  auto_spam integer,
  auto_rejeitados integer,
  -- Verdadeiro depois que o mês inteiro (campanhas e automações) foi buscado.
  completo boolean not null default false,
  atualizado_em timestamptz not null default now()
);

alter table rd_mensal_api enable row level security;
drop policy if exists "rd_mensal_api_lideranca" on rd_mensal_api;
create policy "rd_mensal_api_lideranca" on rd_mensal_api for select using (public.eh_lideranca());

-- Meta de leads ativos e a projeção de referência (fica parada, para comparar mês a mês).
create table if not exists rd_meta (
  id integer primary key default 1 check (id = 1),
  alvo_ativos integer not null check (alvo_ativos > 0),
  base_referencia date not null,
  base_ativos integer not null check (base_ativos >= 0),
  ritmo_mensal integer not null,
  atualizado_em timestamptz not null default now()
);

alter table rd_meta enable row level security;
drop policy if exists "rd_meta_lideranca" on rd_meta;
create policy "rd_meta_lideranca" on rd_meta for all using (public.eh_lideranca()) with check (public.eh_lideranca());

-- Partida: 248.869 ativos em 03/12/2026. Ritmo = média de novos leads de set–nov (9.632)
-- menos a média de descadastros e spam das campanhas já guardadas no mesmo período (685).
insert into rd_meta (id, alvo_ativos, base_referencia, base_ativos, ritmo_mensal)
values (1, 275000, '2026-12-03', 248869, 8947)
on conflict (id) do nothing;
