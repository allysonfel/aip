-- Central FUNDAC (modo Real e modo Teste). Tabelas separadas, todas com prefixo fundac_.
-- Idempotente: pode rodar de novo sem perder dados. Aplicar com o usuário dono do banco.
-- O motor de IA usa o papel fundac_motor, que só enxerga estas tabelas.

create table if not exists fundac_usuarios (
  id serial primary key,
  nome text not null,
  login text not null unique,
  senha_hash text not null,               -- scrypt (ver src/lib/fundac/senha.ts)
  perfil text not null check (perfil in ('operador', 'admin', 'gestor')),
  ativo boolean not null default true,
  trocar_senha boolean not null default true,
  criado_em timestamptz not null default now(),
  ultimo_acesso timestamptz
);

create table if not exists fundac_sessoes (
  token_hash text primary key,            -- sha256 do token; o token só existe no cookie
  usuario_id int not null references fundac_usuarios(id) on delete cascade,
  criada_em timestamptz not null default now(),
  expira_em timestamptz not null
);
create index if not exists fundac_sessoes_usuario on fundac_sessoes(usuario_id);

create table if not exists fundac_videos (
  id serial primary key,
  nome text not null,
  arquivo text not null unique,           -- nome do arquivo no volume do motor
  duracao_s real,
  largura int,
  altura int,
  origem text,                            -- de onde veio (link)
  licenca text,
  autor text,
  observacao text,
  enviado_por int references fundac_usuarios(id) on delete set null,
  criado_em timestamptz not null default now()
);

create table if not exists fundac_cameras (
  id serial primary key,
  nome text not null,
  area text not null default '',
  codigo_plano text,                      -- código da câmera no plano das 145 (se houver)
  fonte text not null check (fonte in ('rtsp', 'video')),
  endereco_cifrado text,                  -- AES-256-GCM; nunca volta para a tela
  video_id int references fundac_videos(id) on delete set null,
  teste boolean not null default false,   -- câmera de "Vídeo de teste": só aparece no modo Teste
  ligada boolean not null default true,
  status text not null default 'desligada' check (status in ('online', 'offline', 'conectando', 'desligada')),
  status_em timestamptz,
  fps real,
  largura int,
  altura int,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists fundac_areas (
  id serial primary key,
  camera_id int not null references fundac_cameras(id) on delete cascade,
  nome text not null,
  tipo text not null default 'cerca' check (tipo in ('cerca')),
  poligono jsonb not null,                -- [[x,y], ...] de 0 a 1
  alvo text not null default 'pessoa' check (alvo in ('pessoa', 'veiculo', 'ambos')),
  hora_inicio time,                       -- nulo = o dia todo
  hora_fim time,
  dias int[] not null default '{0,1,2,3,4,5,6}', -- 0 = domingo
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists fundac_ocorrencias (
  id serial primary key,
  titulo text not null,
  situacao text not null default 'aberta' check (situacao in ('aberta', 'em_analise', 'encaminhada', 'encerrada')),
  teste boolean not null default false,
  criado_por int references fundac_usuarios(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists fundac_alertas (
  id bigserial primary key,
  camera_id int references fundac_cameras(id) on delete set null,
  area_id int references fundac_areas(id) on delete set null,
  tipo text not null,
  gravidade text not null default 'alto' check (gravidade in ('critico', 'alto', 'atencao')),
  teste boolean not null,
  descricao text not null default '',
  objeto jsonb,                           -- classe, número do acompanhamento, caixa
  status text not null default 'aberto' check (status in ('aberto', 'confirmado', 'descartado', 'acionado')),
  ocorrencia_id int references fundac_ocorrencias(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists fundac_alertas_data on fundac_alertas(teste, criado_em desc);

create table if not exists fundac_fotos (
  alerta_id bigint primary key references fundac_alertas(id) on delete cascade,
  jpeg bytea not null,
  criado_em timestamptz not null default now()
);

-- Marcação certo/errado: guarda uma cópia da foto (a do alerta some com a limpeza de 30 dias).
create table if not exists fundac_marcacoes (
  id bigserial primary key,
  alerta_id bigint not null references fundac_alertas(id) on delete cascade,
  usuario_id int references fundac_usuarios(id) on delete set null,
  resultado text not null check (resultado in ('certo', 'errado')),
  jpeg bytea,
  objeto jsonb,
  criado_em timestamptz not null default now()
);
create index if not exists fundac_marcacoes_alerta on fundac_marcacoes(alerta_id);

create table if not exists fundac_historico (
  id bigserial primary key,
  usuario_id int references fundac_usuarios(id) on delete set null,
  acao text not null,
  alvo text,
  detalhes jsonb,
  ip text,
  criado_em timestamptz not null default now()
);
create index if not exists fundac_historico_data on fundac_historico(criado_em desc);

create table if not exists fundac_config (
  chave text primary key,
  valor jsonb not null,
  atualizado_em timestamptz not null default now()
);
insert into fundac_config (chave, valor) values ('retencao_fotos_dias', '30') on conflict do nothing;

-- Estado do motor (uma linha): para medir quantas câmeras o servidor aguenta.
create table if not exists fundac_motor (
  id int primary key default 1 check (id = 1),
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

-- Papel do motor: só estas tabelas, e só o necessário.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'fundac_motor') then
    create role fundac_motor login;
  end if;
end $$;
grant select on fundac_cameras, fundac_areas, fundac_videos, fundac_config, fundac_ocorrencias to fundac_motor;
grant update (status, status_em, fps, largura, altura, ligada) on fundac_cameras to fundac_motor;
grant select, insert on fundac_alertas to fundac_motor;
grant select, insert, delete on fundac_fotos to fundac_motor;
grant select, insert, update on fundac_motor to fundac_motor;
grant usage on sequence fundac_alertas_id_seq to fundac_motor;
