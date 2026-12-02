-- =====================================================================
-- 0099 — Tarefas: mais de um colaborador por card.
-- `colaboradores` guarda todos; `colaborador_id` continua com o primeiro. Pode rodar mais de uma vez.
-- =====================================================================

alter table tarefas add column if not exists colaboradores uuid[] not null default '{}';
update tarefas set colaboradores = array[colaborador_id] where colaborador_id is not null and colaboradores = '{}';
create index if not exists tarefas_colaboradores_idx on tarefas using gin (colaboradores);

-- Todo colaborador enxerga e edita o card, como o responsável.
drop policy if exists "tarefas_select" on tarefas;
create policy "tarefas_select" on tarefas for select using (
  public.eh_lideranca() or responsavel_id = auth.uid() or colaborador_id = auth.uid() or auth.uid() = any (colaboradores)
);

drop policy if exists "tarefas_update" on tarefas;
create policy "tarefas_update" on tarefas for update using (
  public.eh_lideranca() or responsavel_id = auth.uid() or colaborador_id = auth.uid() or auth.uid() = any (colaboradores)
);
