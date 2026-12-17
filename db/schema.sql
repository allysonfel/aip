-- Schema do Sistema AIP — Postgres puro, sem ORM (lib `postgres`).
-- Todas as tabelas de negócio (exceto `empresas` em si) carregam
-- empresa_id — todo filtro/relatório da aplicação DEVE incluir
-- `WHERE empresa_id = $1` (ver src/lib/tenant.ts). Não há Row Level
-- Security do Postgres habilitado nesta fase (ver DECISIONS.md) — o
-- isolamento é garantido na camada de aplicação.

-- ============================================================
-- TENANCY: empresa cliente -> unidade -> departamento -> colaborador/dispositivo
-- ============================================================

CREATE TABLE IF NOT EXISTS empresas (
  id            SERIAL PRIMARY KEY,
  nome          TEXT NOT NULL,
  cnpj          TEXT UNIQUE,
  ativo         BOOLEAN NOT NULL DEFAULT true,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS unidades (
  id            SERIAL PRIMARY KEY,
  empresa_id    INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  nome          TEXT NOT NULL,
  cidade        TEXT,
  estado        TEXT,
  latitude      DOUBLE PRECISION,
  longitude     DOUBLE PRECISION,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_unidades_empresa ON unidades(empresa_id);

CREATE TABLE IF NOT EXISTS departamentos (
  id            SERIAL PRIMARY KEY,
  empresa_id    INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  unidade_id    INT REFERENCES unidades(id) ON DELETE SET NULL,
  nome          TEXT NOT NULL,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_departamentos_empresa ON departamentos(empresa_id);

-- status: ativo | ferias | afastado | desligado
CREATE TABLE IF NOT EXISTS colaboradores (
  id                      SERIAL PRIMARY KEY,
  empresa_id              INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  unidade_id              INT REFERENCES unidades(id) ON DELETE SET NULL,
  departamento_id         INT REFERENCES departamentos(id) ON DELETE SET NULL,
  nome                    TEXT NOT NULL,
  cargo                   TEXT,
  cpf                     TEXT,
  email                   TEXT,
  telefone                TEXT,
  data_admissao           DATE,
  status                  TEXT NOT NULL DEFAULT 'ativo',
  -- Jornada esperada — usada pelo cálculo de Banco de Horas (ver
  -- src/lib/bancoHoras.ts). Simplificação de MVP: uma jornada única
  -- por colaborador (não por dia da semana) — ver DECISIONS.md.
  jornada_semanal_horas   NUMERIC(5,2) NOT NULL DEFAULT 44,
  horario_entrada_padrao  TIME NOT NULL DEFAULT '08:00',
  horario_saida_padrao    TIME NOT NULL DEFAULT '18:00',
  foto_referencia_url     TEXT,
  criado_em               TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_colaboradores_empresa ON colaboradores(empresa_id);
CREATE INDEX IF NOT EXISTS idx_colaboradores_status ON colaboradores(empresa_id, status);

-- tipo: notebook | celular
CREATE TABLE IF NOT EXISTS dispositivos (
  id                  SERIAL PRIMARY KEY,
  empresa_id          INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  colaborador_id      INT REFERENCES colaboradores(id) ON DELETE SET NULL,
  unidade_id          INT REFERENCES unidades(id) ON DELETE SET NULL,
  tipo                TEXT NOT NULL DEFAULT 'notebook',
  nome                TEXT NOT NULL,
  identificador       TEXT,
  online              BOOLEAN NOT NULL DEFAULT false,
  ultima_latitude     DOUBLE PRECISION,
  ultima_longitude    DOUBLE PRECISION,
  ultima_cidade       TEXT,
  ultimo_ping_em      TIMESTAMPTZ,
  criado_em           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_dispositivos_empresa ON dispositivos(empresa_id);

-- ============================================================
-- AUTENTICAÇÃO — sessão própria (cookie + tabela), sem framework externo
-- (stack reaproveitada não inclui NextAuth — ver DECISIONS.md).
-- role: ADMIN | GESTOR | COLABORADOR
-- ============================================================

CREATE TABLE IF NOT EXISTS usuarios (
  id              SERIAL PRIMARY KEY,
  empresa_id      INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  colaborador_id  INT REFERENCES colaboradores(id) ON DELETE SET NULL,
  username        TEXT NOT NULL,
  senha_hash      TEXT NOT NULL,
  nome            TEXT NOT NULL,
  role            TEXT NOT NULL DEFAULT 'COLABORADOR',
  ativo           BOOLEAN NOT NULL DEFAULT true,
  criado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Login é por empresa: o mesmo username pode existir em empresas
  -- diferentes (dois clientes distintos), mas não duas vezes na mesma.
  UNIQUE (empresa_id, username)
);

CREATE TABLE IF NOT EXISTS sessoes (
  token       TEXT PRIMARY KEY,
  usuario_id  INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_em   TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessoes_usuario ON sessoes(usuario_id);

-- ============================================================
-- CONFIGURAÇÕES — critérios do Ponto IA e limiares de alerta, por empresa
-- ============================================================

CREATE TABLE IF NOT EXISTS criterios_ponto (
  empresa_id                    INT PRIMARY KEY REFERENCES empresas(id) ON DELETE CASCADE,
  verificar_rosto                BOOLEAN NOT NULL DEFAULT true,
  verificar_uniforme              BOOLEAN NOT NULL DEFAULT true,
  verificar_cracha                BOOLEAN NOT NULL DEFAULT true,
  verificar_calcado               BOOLEAN NOT NULL DEFAULT false,
  raio_geolocalizacao_metros      INT NOT NULL DEFAULT 200,
  limiar_atraso_minutos           INT NOT NULL DEFAULT 10,
  limiar_ociosidade_minutos       INT NOT NULL DEFAULT 60,
  limiar_cartao_sem_assinatura_dias INT NOT NULL DEFAULT 5,
  limiar_ajuste_pendente_dias     INT NOT NULL DEFAULT 3,
  percentual_hora_extra_padrao    INT NOT NULL DEFAULT 50,
  atualizado_em                   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- PONTO IA
-- ============================================================

-- tipo: ENTRADA_1 | SAIDA_1 | ENTRADA_2 | SAIDA_2 | ENTRADA_3 | SAIDA_3
-- Imutável por design: a aplicação nunca faz UPDATE/DELETE aqui, só
-- INSERT (ver src/lib/ponto.ts) — correções acontecem em ajustes_ponto.
CREATE TABLE IF NOT EXISTS registros_ponto (
  id                  SERIAL PRIMARY KEY,
  empresa_id          INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  colaborador_id      INT NOT NULL REFERENCES colaboradores(id) ON DELETE CASCADE,
  tipo                TEXT NOT NULL,
  registrado_em       TIMESTAMPTZ NOT NULL DEFAULT now(),
  foto_url            TEXT,
  latitude            DOUBLE PRECISION,
  longitude           DOUBLE PRECISION,
  endereco_aprox      TEXT,
  -- {rosto_ok, uniforme_ok, cracha_ok, calcado_ok, aprovado, confianca, observacao}
  analise_ia          JSONB,
  criado_em           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_registros_ponto_colab ON registros_ponto(colaborador_id, registrado_em);
CREATE INDEX IF NOT EXISTS idx_registros_ponto_empresa ON registros_ponto(empresa_id, registrado_em);

-- tipo_ajuste: inclusao | correcao | exclusao_justificada
-- status: pendente | aprovado | rejeitado
CREATE TABLE IF NOT EXISTS ajustes_ponto (
  id                  SERIAL PRIMARY KEY,
  empresa_id          INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  colaborador_id      INT NOT NULL REFERENCES colaboradores(id) ON DELETE CASCADE,
  registro_ponto_id   INT REFERENCES registros_ponto(id) ON DELETE SET NULL,
  tipo_ajuste         TEXT NOT NULL,
  tipo_marcacao       TEXT,
  horario_original    TIMESTAMPTZ,
  horario_ajustado    TIMESTAMPTZ NOT NULL,
  justificativa       TEXT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'pendente',
  solicitado_por      INT REFERENCES usuarios(id) ON DELETE SET NULL,
  analisado_por       INT REFERENCES usuarios(id) ON DELETE SET NULL,
  analisado_em        TIMESTAMPTZ,
  criado_em           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ajustes_ponto_empresa ON ajustes_ponto(empresa_id, status);

-- Assinatura digital do cartão-ponto por período (uma linha por
-- colaborador+período; assinado_em NULL = pendente).
CREATE TABLE IF NOT EXISTS assinaturas_ponto (
  id                SERIAL PRIMARY KEY,
  empresa_id        INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  colaborador_id    INT NOT NULL REFERENCES colaboradores(id) ON DELETE CASCADE,
  periodo_inicio    DATE NOT NULL,
  periodo_fim       DATE NOT NULL,
  assinado_em       TIMESTAMPTZ,
  criado_em         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (colaborador_id, periodo_inicio, periodo_fim)
);
CREATE INDEX IF NOT EXISTS idx_assinaturas_pendentes ON assinaturas_ponto(empresa_id, assinado_em);

-- tipo: ferias | afastamento | home_office
-- status: solicitado | aprovado | rejeitado | em_andamento | concluido
CREATE TABLE IF NOT EXISTS eventos_pessoas (
  id              SERIAL PRIMARY KEY,
  empresa_id      INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  colaborador_id  INT NOT NULL REFERENCES colaboradores(id) ON DELETE CASCADE,
  tipo            TEXT NOT NULL,
  data_inicio     DATE NOT NULL,
  data_fim        DATE,
  status          TEXT NOT NULL DEFAULT 'solicitado',
  observacao      TEXT,
  criado_em       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_eventos_pessoas_empresa ON eventos_pessoas(empresa_id, data_inicio);

-- ============================================================
-- USO DIGITAL — ingestão de eventos do agente de desktop (futuro).
-- Ver DECISIONS.md para o contrato do endpoint de ingestão.
-- ============================================================

CREATE TABLE IF NOT EXISTS uso_digital_eventos (
  id                  BIGSERIAL PRIMARY KEY,
  empresa_id          INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  colaborador_id      INT NOT NULL REFERENCES colaboradores(id) ON DELETE CASCADE,
  dispositivo_id      INT REFERENCES dispositivos(id) ON DELETE SET NULL,
  aplicativo_ou_site  TEXT NOT NULL,
  cliques             INT NOT NULL DEFAULT 1,
  ocorrido_em         TIMESTAMPTZ NOT NULL DEFAULT now(),
  criado_em           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_uso_digital_colab ON uso_digital_eventos(colaborador_id, ocorrido_em);
CREATE INDEX IF NOT EXISTS idx_uso_digital_empresa ON uso_digital_eventos(empresa_id, ocorrido_em);

-- Autenticação do futuro agente de desktop (ver DECISIONS.md pro
-- contrato completo do endpoint de ingestão): uma chave de API por
-- empresa + um código estável por colaborador, pra identificar quem
-- mandou o evento sem precisar de sessão de navegador.
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS chave_api TEXT UNIQUE;
ALTER TABLE colaboradores ADD COLUMN IF NOT EXISTS codigo_agente TEXT UNIQUE;

-- ============================================================
-- USUÁRIOS DO SHOPPING — permissões por aba, troca de senha obrigatória,
-- bloqueio por tentativas erradas. Só o administrador geral gerencia.
-- ============================================================

ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS telefone TEXT;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS admin_geral BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS abas TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS perfil_modelo TEXT;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS trocar_senha BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS tentativas_falhas INT NOT NULL DEFAULT 0;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS bloqueado_ate TIMESTAMPTZ;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS ultimo_acesso TIMESTAMPTZ;

-- Instalação que já existia: o admin de exemplo vira administrador geral
-- (sem isso ninguém conseguiria gerenciar usuários depois da atualização).
UPDATE usuarios SET admin_geral = true
WHERE username = 'admin' AND role = 'ADMIN' AND NOT EXISTS (SELECT 1 FROM usuarios WHERE admin_geral);

CREATE TABLE IF NOT EXISTS auditoria (
  id               SERIAL PRIMARY KEY,
  empresa_id       INT REFERENCES empresas(id) ON DELETE CASCADE,
  usuario_id       INT REFERENCES usuarios(id) ON DELETE SET NULL,  -- quem fez
  alvo_usuario_id  INT REFERENCES usuarios(id) ON DELETE SET NULL,  -- em quem
  acao             TEXT NOT NULL,
  detalhes         JSONB,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_auditoria_empresa ON auditoria(empresa_id, criado_em DESC);

CREATE TABLE IF NOT EXISTS configuracoes_shopping (
  empresa_id                    INT PRIMARY KEY REFERENCES empresas(id) ON DELETE CASCADE,
  nome                          TEXT NOT NULL DEFAULT 'Caruaru Shopping',
  cidade                        TEXT NOT NULL DEFAULT 'Caruaru · PE',
  logo                          TEXT,          -- imagem em data URL (pequena)
  fuso                          TEXT NOT NULL DEFAULT 'America/Recife',
  abre                          TEXT NOT NULL DEFAULT '10:00',
  fecha                         TEXT NOT NULL DEFAULT '22:00',
  domingo_abre                  TEXT NOT NULL DEFAULT '12:00',
  domingo_fecha                 TEXT NOT NULL DEFAULT '20:00',
  retencao_evidencias_dias      INT NOT NULL DEFAULT 30,
  retencao_busca_crianca_horas  INT NOT NULL DEFAULT 24,
  pergunte_ativo                BOOLEAN NOT NULL DEFAULT true,
  pergunte_limite_dia           INT NOT NULL DEFAULT 30,
  deteccao_confianca            REAL NOT NULL DEFAULT 0.4,
  deteccao_fps                  REAL NOT NULL DEFAULT 3,
  sessao_horas                  INT NOT NULL DEFAULT 12,
  max_tentativas                INT NOT NULL DEFAULT 5,
  bloqueio_minutos              INT NOT NULL DEFAULT 15,
  atualizado_em                 TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Pedidos de contato do site institucional (ver (site)/contato/acoes.ts)
-- Desde 2026-11-10: whatsapp guarda "Canal: +DDI número"; tipo_organizacao pode
-- ter várias opções separadas por vírgula; empresa, cidade_estado, solucao e
-- quantidade_cameras não são mais perguntadas (gravadas vazias). O produto de
-- onde a pessoa veio fica em origem.
CREATE TABLE IF NOT EXISTS contatos_site (
  id                  SERIAL PRIMARY KEY,
  nome                TEXT NOT NULL,
  email               TEXT NOT NULL,
  whatsapp            TEXT NOT NULL,
  empresa             TEXT NOT NULL,
  cargo               TEXT,
  cidade_estado       TEXT NOT NULL,
  tipo_organizacao    TEXT NOT NULL,
  solucao             TEXT NOT NULL,
  quantidade_cameras  TEXT NOT NULL,
  mensagem            TEXT NOT NULL,
  aceite_privacidade  BOOLEAN NOT NULL,
  origem              TEXT,
  criado_em           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_contatos_site_criado ON contatos_site(criado_em DESC);

-- ============================================================
-- SHOPPING · BUSCA DE PESSOAS, SEGURANÇA E ESTACIONAMENTO (2026-11-30)
-- ============================================================
-- Abas renomeadas/removidas: "crianca-perdida" virou "busca-pessoas";
-- "zonas-mortas" saiu do painel.
UPDATE usuarios SET abas = array_replace(abas, 'crianca-perdida', 'busca-pessoas') WHERE 'crianca-perdida' = ANY(abas);
UPDATE usuarios SET abas = array_remove(abas, 'zonas-mortas') WHERE 'zonas-mortas' = ANY(abas);
-- Lojista (role LOJISTA): usuário ligado a uma loja, só usa o botão de furto.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS loja_id INT;

-- Configuração dos módulos (cerca, avisos, limites, estacionamento), em JSON.
CREATE TABLE IF NOT EXISTS shopping_modulos (
  empresa_id     INT PRIMARY KEY REFERENCES empresas(id) ON DELETE CASCADE,
  dados          JSONB NOT NULL DEFAULT '{}',
  atualizado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shopping_lojas (
  id          SERIAL PRIMARY KEY,
  empresa_id  INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  nome        TEXT NOT NULL,
  piso        TEXT NOT NULL DEFAULT 'T',
  luc         TEXT,
  ativa       BOOLEAN NOT NULL DEFAULT true,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, nome)
);

-- Central de alertas (Segurança e Estacionamento).
-- status: novo | em_atendimento | confirmado | descartado | encerrado
CREATE TABLE IF NOT EXISTS seg_alertas (
  id                     SERIAL PRIMARY KEY,
  empresa_id             INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  tipo                   TEXT NOT NULL,
  origem                 TEXT NOT NULL DEFAULT 'motor',
  titulo                 TEXT NOT NULL,
  descricao              TEXT,
  camera                 TEXT,
  local                  JSONB,
  foto                   TEXT,
  dados                  JSONB NOT NULL DEFAULT '{}',
  prioridade             INT NOT NULL DEFAULT 2,
  status                 TEXT NOT NULL DEFAULT 'novo',
  nivel                  INT NOT NULL DEFAULT 0,
  proximo_escalonamento  TIMESTAMPTZ,
  confirmado_por         INT REFERENCES usuarios(id) ON DELETE SET NULL,
  confirmado_em          TIMESTAMPTZ,
  criado_em              TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_seg_alertas_empresa ON seg_alertas(empresa_id, criado_em DESC);

-- Histórico de cada alerta: avisos enviados, confirmações, decisões.
CREATE TABLE IF NOT EXISTS seg_alerta_eventos (
  id          SERIAL PRIMARY KEY,
  empresa_id  INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  alerta_id   INT REFERENCES seg_alertas(id) ON DELETE CASCADE,
  acao        TEXT NOT NULL,
  canal       TEXT,
  destino     TEXT,
  usuario_id  INT REFERENCES usuarios(id) ON DELETE SET NULL,
  detalhes    JSONB,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_seg_eventos_empresa ON seg_alerta_eventos(empresa_id, criado_em DESC);

-- Botão do lojista. status: recebido | em_busca | localizado | encerrado
CREATE TABLE IF NOT EXISTS seg_furtos (
  id            SERIAL PRIMARY KEY,
  empresa_id    INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  loja_id       INT REFERENCES shopping_lojas(id) ON DELETE SET NULL,
  usuario_id    INT REFERENCES usuarios(id) ON DELETE SET NULL,
  o_que         TEXT NOT NULL,
  ocorrido_em   TIMESTAMPTZ NOT NULL,
  descricao     JSONB NOT NULL DEFAULT '{}',
  foto          TEXT,
  status        TEXT NOT NULL DEFAULT 'recebido',
  alerta_id     INT REFERENCES seg_alertas(id) ON DELETE SET NULL,
  atencao_ate   TIMESTAMPTZ,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Lista de restrição: só com boletim de ocorrência. Foto do rosto só de
-- quem está aqui. Remoção é lógica (fica registrada).
CREATE TABLE IF NOT EXISTS seg_restricao (
  id               SERIAL PRIMARY KEY,
  empresa_id       INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  nome             TEXT,
  bo               TEXT NOT NULL,
  motivo           TEXT NOT NULL,
  foto             TEXT NOT NULL,
  data_ocorrencia  DATE NOT NULL,
  validade         DATE NOT NULL,
  criado_por       INT REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT now(),
  removido_em      TIMESTAMPTZ,
  removido_por     INT REFERENCES usuarios(id) ON DELETE SET NULL,
  remocao_motivo   TEXT
);

-- Placas: lista de alerta e veículos liberados (acesso por placa, credencial PCD/idoso, doca).
CREATE TABLE IF NOT EXISTS est_placas (
  id           SERIAL PRIMARY KEY,
  empresa_id   INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  lista        TEXT NOT NULL,           -- alerta | liberado
  placa        TEXT NOT NULL,
  categoria    TEXT,                    -- lojista, funcionario, fornecedor, vip, pcd, idoso, limpeza, seguranca, manutencao
  nome         TEXT,
  motivo       TEXT,
  validade     DATE,
  horario      JSONB,
  criado_por   INT REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
  removido_em  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_est_placas ON est_placas(empresa_id, lista, placa);

-- Passagens lidas pelas câmeras do estacionamento. Placa aberta e imagem
-- somem depois da retenção; as estatísticas usam só a placa codificada.
CREATE TABLE IF NOT EXISTS est_passagens (
  id           BIGSERIAL PRIMARY KEY,
  empresa_id   INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  placa_hash   TEXT NOT NULL,
  placa        TEXT,
  tipo         TEXT,
  cor          TEXT,
  modelo       TEXT,
  camera       TEXT,
  setor        TEXT,
  entrada      TIMESTAMPTZ NOT NULL,
  saida        TIMESTAMPTZ,
  imagem       TEXT,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_est_passagens ON est_passagens(empresa_id, entrada DESC);
CREATE INDEX IF NOT EXISTS idx_est_passagens_hash ON est_passagens(empresa_id, placa_hash);

-- Registro de cada acesso por placa (cancela preparada, não ligada).
CREATE TABLE IF NOT EXISTS est_acessos (
  id          BIGSERIAL PRIMARY KEY,
  empresa_id  INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  placa_id    INT REFERENCES est_placas(id) ON DELETE SET NULL,
  placa       TEXT NOT NULL,
  cancela     TEXT,
  liberado    BOOLEAN NOT NULL,
  motivo      TEXT,
  em          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tickets e pagamentos importados (CSV agora, API depois).
CREATE TABLE IF NOT EXISTS est_tickets (
  id             BIGSERIAL PRIMARY KEY,
  empresa_id     INT NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  lote           TEXT NOT NULL,
  ticket         TEXT NOT NULL,
  placa          TEXT,
  entrada        TIMESTAMPTZ,
  saida          TIMESTAMPTZ,
  cabine         TEXT,
  valor          NUMERIC(10,2),
  pago           BOOLEAN NOT NULL DEFAULT false,
  importado_por  INT REFERENCES usuarios(id) ON DELETE SET NULL,
  importado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_est_tickets ON est_tickets(empresa_id, entrada);

-- ============================================================
-- LEADS DA LANDING /forms (2026-12-17)
-- ============================================================
-- Formulário de captação em aipbrasil.com/forms e painel /admin/leads.
-- whatsapp guarda só os 11 dígitos (DDD + número). duplicado_de aponta
-- para o lead mais antigo com o mesmo WhatsApp; mesclado_em_id marca o
-- lead que foi juntado a outro (some da lista, nada é apagado).
CREATE TABLE IF NOT EXISTS leads (
  id                   SERIAL PRIMARY KEY,
  nome                 TEXT NOT NULL,
  whatsapp             TEXT NOT NULL,
  segmento             TEXT NOT NULL,
  cargo                TEXT NOT NULL,
  faixa_cameras        TEXT NOT NULL,
  status               TEXT NOT NULL DEFAULT 'novo',
  consentimento_em     TIMESTAMPTZ,
  pagina               TEXT,
  referencia           TEXT,
  utm_source           TEXT,
  utm_medium           TEXT,
  utm_campaign         TEXT,
  utm_content          TEXT,
  utm_term             TEXT,
  fbclid               TEXT,
  gclid                TEXT,
  dispositivo          TEXT,
  user_agent           TEXT,
  meta_event_id        TEXT,
  duplicado_de         INT,
  mesclado_em_id       INT,
  mesclado_em          TIMESTAMPTZ,
  primeiro_contato_em  TIMESTAMPTZ,
  visto_em             TIMESTAMPTZ,
  criado_em            TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_leads_criado ON leads(criado_em DESC);
CREATE INDEX IF NOT EXISTS idx_leads_whatsapp ON leads(whatsapp);

CREATE TABLE IF NOT EXISTS leads_historico (
  id         SERIAL PRIMARY KEY,
  lead_id    INT NOT NULL REFERENCES leads(id),
  de         TEXT,
  para       TEXT NOT NULL,
  por        TEXT NOT NULL,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_leads_historico_lead ON leads_historico(lead_id, criado_em);

CREATE TABLE IF NOT EXISTS leads_notas (
  id         SERIAL PRIMARY KEY,
  lead_id    INT NOT NULL REFERENCES leads(id),
  texto      TEXT NOT NULL,
  por        TEXT NOT NULL,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_leads_notas_lead ON leads_notas(lead_id, criado_em);
