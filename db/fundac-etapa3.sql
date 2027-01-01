-- Central FUNDAC · etapa 3: busca pela aparência (roupa) e trajeto entre câmeras.
-- Sem rosto, sem nome, sem identificar ninguém: só cor da roupa, mochila/bolsa e um resumo das cores.
-- Nada aqui altera a cerca digital.

-- horário original do trecho (vídeo de teste): as pessoas do vídeo ficam com o horário em que ele foi gravado
alter table fundac_videos add column if not exists inicio_original timestamptz;

-- posição da câmera para o caminho no mapa e as câmeras que enxergam a mesma área (podem coincidir no mesmo instante)
alter table fundac_cameras add column if not exists lat double precision;
alter table fundac_cameras add column if not exists lng double precision;
alter table fundac_cameras add column if not exists mesma_area int[] not null default '{}';

-- uma linha por passagem de pessoa numa câmera (analisada uma vez, nas melhores imagens)
create table if not exists fundac_pessoas (
  id bigserial primary key,
  camera_id int not null references fundac_cameras(id) on delete cascade,
  camera_nome text,
  teste boolean not null,
  numero int,                        -- número do acompanhamento na câmera (não identifica ninguém)
  entrou_em timestamptz not null,
  saiu_em timestamptz not null,
  video_s numeric(8,2),              -- posição no vídeo de teste quando entrou
  cor_cima text not null,
  cor_cima_2 text,
  cor_cima_conf real,
  cor_baixo text not null,
  cor_baixo_2 text,
  cor_baixo_conf real,
  mochila_bolsa text not null,       -- sim | não | não visível
  chapeu_bone text not null,         -- não visível (sem modelo com licença comercial clara para isso)
  resumo real[] not null,            -- cores por faixa do corpo (para "buscar parecidas")
  altura_px real,
  criado_em timestamptz not null default now()
);
create index if not exists fundac_pessoas_busca on fundac_pessoas(teste, entrou_em desc);
create index if not exists fundac_pessoas_camera on fundac_pessoas(camera_id, entrou_em desc);

create table if not exists fundac_pessoa_fotos (
  pessoa_id bigint not null references fundac_pessoas(id) on delete cascade,
  ordem smallint not null,
  jpeg bytea not null,
  caixa jsonb,
  primary key (pessoa_id, ordem)
);

-- trajeto montado pelo operador: só os resultados que ele confirmou como a mesma pessoa
create table if not exists fundac_trajetos (
  id bigserial primary key,
  teste boolean not null,
  titulo text not null default '',
  referencia_id bigint references fundac_pessoas(id) on delete set null,
  ocorrencia_id int references fundac_ocorrencias(id) on delete set null,   -- virou ocorrência: não é apagado pelo prazo
  criado_por int references fundac_usuarios(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists fundac_trajeto_itens (
  trajeto_id bigint not null references fundac_trajetos(id) on delete cascade,
  pessoa_id bigint not null references fundac_pessoas(id) on delete cascade,
  decisao text not null check (decisao in ('mesma', 'outra')),
  semelhanca real,
  usuario_id int references fundac_usuarios(id) on delete set null,
  decidido_em timestamptz not null default now(),
  primary key (trajeto_id, pessoa_id)
);

-- cada confirmação ou recusa, guardada para melhorar a busca (sem foto e sem o resumo da aparência:
-- fica mesmo depois que a passagem é apagada pelo prazo)
create table if not exists fundac_decisoes (
  id bigserial primary key,
  teste boolean not null,
  trajeto_id bigint references fundac_trajetos(id) on delete set null,
  referencia_id bigint references fundac_pessoas(id) on delete set null,
  pessoa_id bigint references fundac_pessoas(id) on delete set null,
  decisao text not null check (decisao in ('mesma', 'outra')),
  semelhanca real,
  mesma_camera boolean,
  intervalo_s real,
  usuario_id int references fundac_usuarios(id) on delete set null,
  criado_em timestamptz not null default now()
);

-- histórico das buscas: quem buscou, o quê e quando
create table if not exists fundac_buscas (
  id bigserial primary key,
  usuario_id int references fundac_usuarios(id) on delete set null,
  teste boolean not null,
  tipo text not null check (tipo in ('roupa', 'parecidas')),
  filtros jsonb not null,
  resultados int not null default 0,
  ip text,
  criado_em timestamptz not null default now()
);
create index if not exists fundac_buscas_data on fundac_buscas(criado_em desc);

insert into fundac_config (chave, valor, atualizado_em) values ('retencao_pessoas_dias', '7', now()) on conflict (chave) do nothing;

-- o motor grava as passagens e apaga as vencidas (as que viraram ocorrência ficam)
grant select, insert, delete on fundac_pessoas, fundac_pessoa_fotos to fundac_motor;
grant usage on sequence fundac_pessoas_id_seq to fundac_motor;
grant select on fundac_trajetos, fundac_trajeto_itens to fundac_motor;
