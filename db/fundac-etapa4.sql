-- Central FUNDAC · etapa 4: leitura de placas no estacionamento.
-- A placa serve só para a segurança da feira: nada de consulta de dono, endereço ou serviço externo.
-- Só acrescenta colunas/tabelas. Nada aqui altera a cerca digital nem a busca pela roupa.

-- a câmera lê placas só se estiver marcada; entrada/saída só quando a câmera for configurada para isso
alter table fundac_cameras add column if not exists leitura_placas boolean not null default false;
alter table fundac_cameras add column if not exists sentido_placas text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'fundac_cameras_sentido_placas') then
    alter table fundac_cameras add constraint fundac_cameras_sentido_placas check (sentido_placas is null or sentido_placas in ('entrada', 'saida'));
  end if;
end $$;

-- uma linha por passagem de veículo numa câmera que lê placas (várias leituras juntadas num resultado)
create table if not exists fundac_veiculos (
  id bigserial primary key,
  camera_id int not null references fundac_cameras(id) on delete cascade,
  camera_nome text,
  teste boolean not null,
  numero int,                          -- número do acompanhamento na câmera
  tipo text not null,                  -- carro | moto | ônibus | caminhão
  passou_em timestamptz not null,
  video_s numeric(8,2),                -- posição no vídeo de teste
  placa_lida text not null default '', -- leitura original da IA; '?' = caractere duvidoso; '' = não legível
  estado text not null check (estado in ('lida', 'possivel', 'parcial', 'nao_legivel')),
  padrao text,                         -- antiga | mercosul
  conf real,
  leituras int not null default 0,     -- quantas imagens do veículo foram lidas
  trocas int[] not null default '{}',  -- posições onde um caractere parecido foi ajustado pelo formato
  largura_placa_px real,               -- largura da placa na imagem da câmera (para medir a qualidade)
  sentido text check (sentido is null or sentido in ('entrada', 'saida')),
  placa_corrigida text,                -- correção do operador (a leitura original fica)
  corrigido_por int references fundac_usuarios(id) on delete set null,
  corrigido_em timestamptz,
  ocorrencia_id int references fundac_ocorrencias(id) on delete set null,  -- virou ocorrência: não é apagada pelo prazo
  criado_em timestamptz not null default now()
);
create index if not exists fundac_veiculos_busca on fundac_veiculos(teste, passou_em desc);
create index if not exists fundac_veiculos_camera on fundac_veiculos(camera_id, passou_em desc);
create index if not exists fundac_veiculos_placa on fundac_veiculos(teste, (coalesce(placa_corrigida, placa_lida)));

create table if not exists fundac_veiculo_fotos (
  veiculo_id bigint not null references fundac_veiculos(id) on delete cascade,
  tipo text not null check (tipo in ('veiculo', 'placa')),
  jpeg bytea not null,
  primary key (veiculo_id, tipo)
);

-- Lista Fundac: placas em atenção (cadastradas pelo admin)
create table if not exists fundac_placas_atencao (
  id serial primary key,
  teste boolean not null,
  placa text not null,
  motivo text not null,
  valida_ate timestamptz,              -- nulo = sem prazo
  ativa boolean not null default true,
  criado_por int references fundac_usuarios(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists fundac_placas_atencao_placa on fundac_placas_atencao(teste, placa);

-- alerta de placa em atenção: um por passagem
alter table fundac_alertas add column if not exists veiculo_id bigint references fundac_veiculos(id) on delete set null;
create unique index if not exists fundac_alertas_um_por_passagem on fundac_alertas(veiculo_id) where veiculo_id is not null;

-- histórico de buscas também para placas
do $$ begin
  alter table fundac_buscas drop constraint if exists fundac_buscas_tipo_check;
  alter table fundac_buscas add constraint fundac_buscas_tipo_check check (tipo in ('roupa', 'parecidas', 'placa'));
end $$;

insert into fundac_config (chave, valor, atualizado_em) values ('retencao_veiculos_dias', '30', now()) on conflict (chave) do nothing;

grant select, insert, delete on fundac_veiculos, fundac_veiculo_fotos to fundac_motor;
grant usage on sequence fundac_veiculos_id_seq to fundac_motor;
grant select on fundac_placas_atencao to fundac_motor;
grant update (veiculo_id) on fundac_alertas to fundac_motor;
