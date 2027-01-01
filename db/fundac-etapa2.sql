-- FUNDAC · etapa 2: cerca digital de verdade. Só acrescenta colunas/tabelas (nada é apagado).

alter table fundac_areas add column if not exists tempo_min_s numeric(4,1) not null default 2;
alter table fundac_areas add column if not exists distante boolean not null default false;
alter table fundac_areas add column if not exists criado_por int references fundac_usuarios(id) on delete set null;
alter table fundac_areas add column if not exists atualizado_por int references fundac_usuarios(id) on delete set null;
alter table fundac_areas add column if not exists atualizado_em timestamptz not null default now();

-- Alerta da cerca: quando entrou, quanto tempo ficou, quando saiu (o mesmo alerta é atualizado).
alter table fundac_alertas add column if not exists entrou_em timestamptz;
alter table fundac_alertas add column if not exists saiu_em timestamptz;
alter table fundac_alertas add column if not exists duracao_s numeric(8,1);
alter table fundac_alertas add column if not exists atualizado_em timestamptz;
alter table fundac_alertas add column if not exists area_nome text;
alter table fundac_alertas add column if not exists camera_nome text;
create index if not exists fundac_alertas_area on fundac_alertas(area_id, criado_em desc);

-- Errado: o motivo (animal, sombra ou reflexo, funcionário autorizado, área mal desenhada, outro).
alter table fundac_marcacoes add column if not exists motivo text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'fundac_marcacoes_motivo') then
    alter table fundac_marcacoes add constraint fundac_marcacoes_motivo
      check (motivo is null or motivo in ('animal', 'sombra_reflexo', 'funcionario', 'area_mal_desenhada', 'outro'));
  end if;
end $$;

-- Entradas que a IA perdeu (anotadas por quem conferiu o vídeo), para medir a qualidade.
create table if not exists fundac_perdidas (
  id bigserial primary key,
  area_id int not null references fundac_areas(id) on delete cascade,
  camera_id int references fundac_cameras(id) on delete cascade,
  teste boolean not null,
  quando timestamptz,
  observacao text,
  usuario_id int references fundac_usuarios(id) on delete set null,
  criado_em timestamptz not null default now()
);

grant update (duracao_s, saiu_em, atualizado_em) on fundac_alertas to fundac_motor;
