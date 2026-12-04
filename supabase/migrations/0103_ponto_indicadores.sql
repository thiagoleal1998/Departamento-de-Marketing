-- =====================================================================
-- 0103 — Gestão > Equipe: indicadores de ponto por pessoa e período.
-- Só a estrutura: os números são dados pessoais e não ficam no repositório.
-- Pode rodar mais de uma vez.
-- =====================================================================

create table if not exists ponto_indicadores (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  inicio date not null,
  fim date not null check (fim >= inicio),
  saldo_minutos integer not null,
  ausencias integer not null default 0,
  pct_ausencia numeric(5,1) not null default 0,
  dias_atestado integer not null default 0,
  pct_atestado numeric(5,1) not null default 0,
  faltas integer not null default 0,
  -- Só existe nos relatórios mais novos.
  dias_sem_marcacao integer,
  jornada_flexivel boolean not null default false,
  -- Vazios quando a jornada é flexível.
  dias_atraso integer,
  pct_atraso numeric(5,1),
  dias_asterisco integer not null default 0,
  marcacoes_ausentes integer not null default 0,
  pct_esquecimento numeric(5,1) not null default 0,
  almoco_acima integer not null default 0,
  pct_almoco_acima numeric(5,1) not null default 0,
  almoco_fora integer not null default 0,
  pct_almoco_fora numeric(5,1) not null default 0,
  sabados integer not null default 0,
  comp_esperada integer not null default 0,
  comp_cumprida integer not null default 0,
  divergencia integer not null default 0,
  atualizado_em timestamptz not null default now(),
  unique (profile_id, inicio, fim)
);

alter table ponto_indicadores enable row level security;

-- Gerente vê todos; líder vê o próprio e o dos colaboradores. Sem escrita pelo navegador.
drop policy if exists "ponto_indicadores_leitura" on ponto_indicadores;
create policy "ponto_indicadores_leitura" on ponto_indicadores for select using (
  public.eh_gerente()
  or (
    public.eh_lideranca()
    and (profile_id = auth.uid() or exists (select 1 from profiles p where p.id = profile_id and p.role = 'colaborador'))
  )
);
