-- Central FUNDAC · etapa 5: fumaça e fogo.
-- Só aviso no painel: não liga para ninguém e não aciona sirene. Apoio à segurança; não substitui
-- alarme de incêndio, extintores nem brigada.
-- Só acrescenta colunas/tabelas. Nada aqui altera a cerca digital, a busca pela roupa nem as placas.

-- detecção por câmera (desligada por padrão), segundos de sinal contínuo antes do alerta e áreas de ignorar
alter table fundac_cameras add column if not exists deteccao_fogo boolean not null default false;
alter table fundac_cameras add column if not exists fogo_segundos int not null default 5;
alter table fundac_cameras add column if not exists fogo_ignorar jsonb not null default '[]'::jsonb;  -- lista de polígonos (pontos de 0 a 1)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'fundac_cameras_fogo_segundos') then
    alter table fundac_cameras add constraint fundac_cameras_fogo_segundos check (fogo_segundos between 2 and 60);
  end if;
end $$;

-- vídeo curto do alerta (os segundos antes do aviso), só quando ficou leve
create table if not exists fundac_fogo_clipes (
  alerta_id bigint primary key references fundac_alertas(id) on delete cascade,
  mp4 bytea not null,
  criado_em timestamptz not null default now()
);

-- motivos de "Errado" próprios de fumaça e fogo (os da cerca continuam)
do $$ begin
  alter table fundac_marcacoes drop constraint if exists fundac_marcacoes_motivo;
  alter table fundac_marcacoes add constraint fundac_marcacoes_motivo
    check (motivo is null or motivo in ('animal', 'sombra_reflexo', 'funcionario', 'area_mal_desenhada', 'outro',
                                        'vapor_comida', 'churrasco_cozinha', 'luz_farol', 'por_do_sol', 'roupa_objeto', 'neblina_poeira'));
end $$;

grant select, insert, delete on fundac_fogo_clipes to fundac_motor;
grant update (descricao, objeto) on fundac_alertas to fundac_motor;
grant update (jpeg) on fundac_fotos to fundac_motor;
