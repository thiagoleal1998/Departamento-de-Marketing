-- Tarefas: status "Suspenso" e "Cancelado", com o motivo. Pode rodar mais de uma vez.
alter type tarefa_status add value if not exists 'suspensa';
alter type tarefa_status add value if not exists 'cancelada';
alter table tarefas add column if not exists status_motivo text;
