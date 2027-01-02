"""Acesso ao banco (papel fundac_motor: só as tabelas fundac_*). Reconecta sozinho."""

from __future__ import annotations

import json
import os
import threading
import time

import psycopg

from util import log


class Banco:
    def __init__(self) -> None:
        self.url = os.environ["DATABASE_URL"]
        self.trava = threading.Lock()
        self.con: psycopg.Connection | None = None

    def _conectar(self) -> psycopg.Connection:
        if self.con is None or self.con.closed:
            self.con = psycopg.connect(self.url, autocommit=True, connect_timeout=10, application_name="fundac-motor")
        return self.con

    def _exec(self, sql: str, args=(), buscar: bool = False):
        for tentativa in range(3):
            try:
                with self.trava:
                    con = self._conectar()
                    with con.cursor() as cur:
                        cur.execute(sql, args)
                        return cur.fetchall() if buscar else None
            except psycopg.OperationalError as e:
                log("banco: conexão caiu, tentando de novo:", type(e).__name__)
                self.con = None
                time.sleep(1 + tentativa * 2)
        raise RuntimeError("banco indisponível")

    def cameras(self) -> list[dict]:
        linhas = self._exec(
            """select c.id, c.nome, c.fonte, c.endereco_cifrado, v.arquivo, c.teste, c.ligada, extract(epoch from v.inicio_original),
                      coalesce(c.leitura_placas, false), c.sentido_placas,
                      coalesce(c.deteccao_fogo, false), c.fogo_segundos, c.fogo_ignorar
               from fundac_cameras c left join fundac_videos v on v.id = c.video_id order by c.id""",
            buscar=True,
        )
        return [dict(id=r[0], nome=r[1], fonte=r[2], cifrado=r[3], arquivo=r[4], teste=r[5], ligada=r[6], inicio_original=float(r[7]) if r[7] is not None else None,
                     placas=bool(r[8]), sentido=r[9], fogo=bool(r[10]), fogo_segundos=r[11], fogo_ignorar=r[12] or [])
                for r in linhas or []]

    def areas(self) -> list[dict]:
        linhas = self._exec(
            "select id, camera_id, nome, poligono, alvo, hora_inicio, hora_fim, dias, ativa, tempo_min_s from fundac_areas order by id",
            buscar=True,
        )
        return [dict(id=r[0], camera_id=r[1], nome=r[2], poligono=json.loads(r[3]) if isinstance(r[3], str) else r[3], alvo=r[4], inicio=r[5], fim=r[6], dias=r[7], ativa=r[8],
                     tempo_min=float(r[9] if r[9] is not None else 2)) for r in linhas or []]

    def config(self, chave: str, padrao):
        r = self._exec("select valor from fundac_config where chave = %s", (chave,), buscar=True)
        return r[0][0] if r else padrao

    def status(self, cam_id: int, status: str, fps: float | None, largura: int | None, altura: int | None) -> None:
        self._exec(
            "update fundac_cameras set status = %s, status_em = now(), fps = %s, largura = %s, altura = %s where id = %s",
            (status, fps, largura, altura, cam_id),
        )

    def desligar(self, cam_id: int, motivo: str) -> None:
        self._exec("update fundac_cameras set ligada = false where id = %s", (cam_id,))
        self.avisar({"tipo": "camera", "id": cam_id, "status": "desligada", "motivo": motivo})

    def avisar(self, evento: dict) -> None:
        self._exec("select pg_notify('fundac_eventos', %s)", (json.dumps(evento),))

    def alerta(self, cam_id: int, area_id: int | None, tipo: str, gravidade: str, teste: bool, descricao: str, objeto: dict, jpeg: bytes,
               entrou_em: float | None = None, duracao: float | None = None, area_nome: str | None = None, camera_nome: str | None = None) -> int:
        r = self._exec(
            """insert into fundac_alertas (camera_id, area_id, tipo, gravidade, teste, descricao, objeto, entrou_em, duracao_s, atualizado_em, area_nome, camera_nome)
               values (%s, %s, %s, %s, %s, %s, %s, to_timestamp(%s), %s, now(), %s, %s) returning id""",
            (cam_id, area_id, tipo, gravidade, teste, descricao, json.dumps(objeto), entrou_em, round(duracao, 1) if duracao is not None else None, area_nome, camera_nome),
            buscar=True,
        )
        aid = int(r[0][0])
        self._exec("insert into fundac_fotos (alerta_id, jpeg) values (%s, %s)", (aid, jpeg))
        self.avisar({"tipo": "alerta", "id": aid, "teste": teste, "camera": cam_id})
        return aid

    def atualizar_alerta(self, alerta_id: int, duracao: float, saiu_em: float | None) -> None:
        """A pessoa continua dentro (duração) ou saiu (saiu_em). Sempre o MESMO alerta."""
        r = self._exec(
            """update fundac_alertas set duracao_s = %s, saiu_em = to_timestamp(%s), atualizado_em = now()
               where id = %s returning teste""",
            (round(duracao, 1), saiu_em, alerta_id),
            buscar=True,
        )
        if r:
            self.avisar({"tipo": "alerta_atualizado", "id": alerta_id, "teste": bool(r[0][0]), "duracao_s": round(duracao, 1), "saiu": saiu_em is not None})

    # ------------------------------------------------------------ etapa 5: fumaça e fogo
    def limpar_clipes(self, dias: int) -> int:
        """Vídeos curtos de fogo/fumaça seguem o mesmo prazo das fotos (ficam se a ocorrência não foi encerrada)."""
        r = self._exec(
            """with apagadas as (
                 delete from fundac_fogo_clipes f using fundac_alertas a
                 where f.alerta_id = a.id and a.criado_em < now() - make_interval(days => %s)
                   and not exists (select 1 from fundac_ocorrencias o where o.id = a.ocorrencia_id and o.situacao <> 'encerrada')
                 returning 1)
               select count(*) from apagadas""",
            (dias,),
            buscar=True,
        )
        return int(r[0][0]) if r else 0

    def alerta_fogo(self, cam_id: int, cam_nome: str, teste: bool, descricao: str, objeto: dict, jpeg: bytes, quando: float, clipe: bytes | None) -> int:
        """Prioridade máxima (crítico). "Possível" até o operador confirmar. Foto com o local marcado e vídeo curto (se leve)."""
        r = self._exec(
            """insert into fundac_alertas (camera_id, tipo, gravidade, teste, descricao, objeto, entrou_em, duracao_s, atualizado_em, camera_nome)
               values (%s, 'Fumaça e fogo', 'critico', %s, %s, %s, to_timestamp(%s), 0, now(), %s) returning id""",
            (cam_id, teste, descricao, json.dumps(objeto), quando, cam_nome),
            buscar=True,
        )
        aid = int(r[0][0])
        self._exec("insert into fundac_fotos (alerta_id, jpeg) values (%s, %s)", (aid, jpeg))
        if clipe:
            self._exec("insert into fundac_fogo_clipes (alerta_id, mp4) values (%s, %s)", (aid, clipe))
        self.avisar({"tipo": "alerta", "id": aid, "teste": teste, "camera": cam_id, "fogo": True})
        return aid

    def atualizar_fogo(self, alerta_id: int, descricao: str | None, objeto: dict | None, jpeg: bytes | None, duracao: float | None, fim: float | None) -> None:
        """Cresceu ou continua: atualiza o MESMO alerta (texto, marcação e foto). fim = a ocorrência terminou."""
        r = self._exec(
            """update fundac_alertas set descricao = coalesce(%s, descricao), objeto = coalesce(%s::jsonb, objeto),
                      duracao_s = coalesce(%s, duracao_s), saiu_em = coalesce(to_timestamp(%s), saiu_em), atualizado_em = now()
               where id = %s returning teste""",
            (descricao, json.dumps(objeto) if objeto is not None else None, round(duracao, 1) if duracao is not None else None, fim, alerta_id),
            buscar=True,
        )
        if jpeg:
            self._exec("update fundac_fotos set jpeg = %s where alerta_id = %s", (jpeg, alerta_id))
        if r:
            self.avisar({"tipo": "alerta_atualizado", "id": alerta_id, "teste": bool(r[0][0]), "duracao_s": round(duracao or 0, 1), "saiu": fim is not None, "fogo": True})

    def estado_motor(self, dados: dict) -> None:
        self._exec(
            """insert into fundac_motor (id, dados, atualizado_em) values (1, %s, now())
               on conflict (id) do update set dados = excluded.dados, atualizado_em = now()""",
            (json.dumps(dados),),
        )

    def limpar_fotos(self, dias: int) -> int:
        """Apaga fotos de alertas com mais de N dias. Fotos de alertas ligados a ocorrência
        que não está encerrada ficam."""
        r = self._exec(
            """with apagadas as (
                 delete from fundac_fotos f using fundac_alertas a
                 where f.alerta_id = a.id and a.criado_em < now() - make_interval(days => %s)
                   and not exists (select 1 from fundac_ocorrencias o where o.id = a.ocorrencia_id and o.situacao <> 'encerrada')
                 returning 1)
               select count(*) from apagadas""",
            (dias,),
            buscar=True,
        )
        return int(r[0][0]) if r else 0

    # ------------------------------------------------------------ etapa 3: aparência das pessoas
    @staticmethod
    def _vetor(v) -> bytes | None:
        """Vetor de aparência compacto: escala (float32) + 768 valores int8."""
        if v is None:
            return None
        import numpy as np
        v = np.asarray(v, np.float32)
        esc = 127.0 / max(1e-6, float(np.abs(v).max()))
        return np.float32(esc).tobytes() + np.clip(np.round(v * esc), -127, 127).astype(np.int8).tobytes()

    def pessoa(self, cam_id: int, cam_nome: str, teste: bool, numero: int, entrou_em: float, saiu_em: float, video_s: float | None, a: dict) -> int:
        r = self._exec(
            """insert into fundac_pessoas (camera_id, camera_nome, teste, numero, entrou_em, saiu_em, video_s, cor_cima, cor_cima_2, cor_cima_conf,
                 cor_baixo, cor_baixo_2, cor_baixo_conf, mochila_bolsa, chapeu_bone, resumo, altura_px, vetor)
               values (%s, %s, %s, %s, to_timestamp(%s), to_timestamp(%s), %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s) returning id""",
            (cam_id, cam_nome, teste, numero, entrou_em, saiu_em, round(video_s, 2) if video_s is not None else None, a["cor_cima"], a["cor_cima_2"], a["cor_cima_conf"],
             a["cor_baixo"], a["cor_baixo_2"], a["cor_baixo_conf"], a["mochila_bolsa"], a["chapeu_bone"], a["resumo"], a["altura_px"], self._vetor(a.get("vetor"))),
            buscar=True,
        )
        pid = int(r[0][0])
        for i, f in enumerate(a["fotos"]):
            self._exec("insert into fundac_pessoa_fotos (pessoa_id, ordem, jpeg, caixa) values (%s, %s, %s, %s)", (pid, i, f["jpeg"], json.dumps({"caixa": f["caixa"], "pos": f.get("pos")})))
        return pid

    def limpar_pessoas(self, dias: int) -> int:
        """Apaga passagens com mais de N dias. As que estão num trajeto que virou ocorrência ficam."""
        r = self._exec(
            """with apagadas as (
                 delete from fundac_pessoas p where p.criado_em < now() - make_interval(days => %s)
                   and not exists (select 1 from fundac_trajeto_itens i join fundac_trajetos t on t.id = i.trajeto_id
                                   where i.pessoa_id = p.id and t.ocorrencia_id is not null)
                   and not exists (select 1 from fundac_trajetos t where t.referencia_id = p.id and t.ocorrencia_id is not null)
                 returning 1)
               select count(*) from apagadas""",
            (dias,),
            buscar=True,
        )
        return int(r[0][0]) if r else 0

    # ------------------------------------------------------------ etapa 4: placas
    def veiculo(self, cam_id: int, cam_nome: str, teste: bool, numero: int, passou_em: float, video_s: float | None, sentido: str | None, v: dict) -> int:
        r = self._exec(
            """insert into fundac_veiculos (camera_id, camera_nome, teste, numero, tipo, passou_em, video_s, placa_lida, estado, padrao, conf, leituras, trocas,
                 largura_placa_px, sentido)
               values (%s, %s, %s, %s, %s, to_timestamp(%s), %s, %s, %s, %s, %s, %s, %s, %s, %s) returning id""",
            (cam_id, cam_nome, teste, numero, v["tipo"], passou_em, round(video_s, 2) if video_s is not None else None, v["placa_lida"], v["estado"],
             v["padrao"] if v["padrao"] in ("antiga", "mercosul") else None, v["conf"], v["leituras"], v["trocas"], v["largura_placa_px"], sentido),
            buscar=True,
        )
        vid = int(r[0][0])
        if v.get("foto"):
            self._exec("insert into fundac_veiculo_fotos (veiculo_id, tipo, jpeg) values (%s, 'veiculo', %s)", (vid, v["foto"]))
        if v.get("placa_jpeg"):
            self._exec("insert into fundac_veiculo_fotos (veiculo_id, tipo, jpeg) values (%s, 'placa', %s)", (vid, v["placa_jpeg"]))
        self.avisar({"tipo": "veiculo", "id": vid, "teste": teste, "camera": cam_id})
        return vid

    def placas_atencao(self, teste: bool) -> list[dict]:
        linhas = self._exec(
            """select id, placa, motivo from fundac_placas_atencao
               where teste = %s and ativa and (valida_ate is null or valida_ate > now())""",
            (teste,), buscar=True,
        )
        return [dict(id=r[0], placa=r[1], motivo=r[2]) for r in linhas or []]

    def alerta_placa(self, cam_id: int, cam_nome: str, teste: bool, veiculo_id: int, gravidade: str, descricao: str, objeto: dict, jpeg: bytes, passou_em: float) -> int | None:
        r = self._exec(
            """insert into fundac_alertas (camera_id, tipo, gravidade, teste, descricao, objeto, entrou_em, atualizado_em, camera_nome, veiculo_id)
               values (%s, 'Placa em atenção', %s, %s, %s, %s, to_timestamp(%s), now(), %s, %s)
               on conflict (veiculo_id) where veiculo_id is not null do nothing returning id""",
            (cam_id, gravidade, teste, descricao, json.dumps(objeto), passou_em, cam_nome, veiculo_id),
            buscar=True,
        )
        if not r:
            return None
        aid = int(r[0][0])
        if jpeg:
            self._exec("insert into fundac_fotos (alerta_id, jpeg) values (%s, %s)", (aid, jpeg))
        self.avisar({"tipo": "alerta", "id": aid, "teste": teste, "camera": cam_id})
        return aid

    def limpar_veiculos(self, dias: int) -> int:
        """Apaga passagens de veículos com mais de N dias. As que viraram ocorrência ficam
        (a própria passagem ou o alerta dela ligado a uma ocorrência)."""
        r = self._exec(
            """with apagadas as (
                 delete from fundac_veiculos v where v.criado_em < now() - make_interval(days => %s)
                   and v.ocorrencia_id is null
                   and not exists (select 1 from fundac_alertas a where a.veiculo_id = v.id and a.ocorrencia_id is not null)
                 returning 1)
               select count(*) from apagadas""",
            (dias,),
            buscar=True,
        )
        return int(r[0][0]) if r else 0
