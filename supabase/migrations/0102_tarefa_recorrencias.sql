-- =====================================================================
-- 0102 — Tarefas recorrentes: datas escolhidas e geração dos cards.
-- Acesso só pelo servidor (que confere quem pode). Pode rodar mais de uma vez.
-- =====================================================================

create table if not exists tarefa_recorrencias (
  id uuid primary key default gen_random_uuid(),
  -- Cópia dos campos do card de origem, usada se ele for excluído.
  modelo jsonb not null,
  datas date[] not null default '{}',
  -- Datas que já viraram card (um card excluído não volta a ser criado).
  geradas date[] not null default '{}',
  antecedencia integer not null default 0 check (antecedencia between 0 and 60),
  ativa boolean not null default true,
  criada_por uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table tarefa_recorrencias enable row level security;
-- Sem policies: nenhum acesso pelo navegador.

alter table tarefas add column if not exists recorrencia_id uuid references tarefa_recorrencias(id) on delete set null;
-- Preenchida nos cards gerados; vazia no card de origem.
alter table tarefas add column if not exists recorrencia_data date;

-- Impede dois cards para a mesma data da mesma série.
create unique index if not exists tarefas_recorrencia_uniq on tarefas (recorrencia_id, recorrencia_data)
  where recorrencia_id is not null and recorrencia_data is not null;
