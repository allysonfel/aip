"""Supervisor do motor: liga e desliga a IA conforme o painel manda.

É o processo principal do contêiner. Não carrega modelo nenhum (só psycopg),
então com a IA pausada o contêiner gasta poucos MB e quase nada de CPU e não
lê nenhuma câmera.

O estado fica no banco (config 'ia'), então sobrevive a reinício do contêiner
e da VPS. Sem registro, o padrão é PAUSADA (modo demonstração).

  config 'ia'        = {"ativa": bool, "desde": iso, "desligar_em": iso|null}
  config 'ia_estado' = o que o supervisor está vendo (para o painel mostrar
                       "ligando", "IA ativa", "pausando")
  ia_registro        = quem ligou/pausou e quando (inclusive o desligamento
                       automático)

Pausar: SIGTERM no motor (ele termina o laço, fecha as câmeras e sai), espera
até 60 s e só então força. Nada é apagado.
"""

from __future__ import annotations

import json
import os
import signal
import subprocess
import sys
import threading
import time
from datetime import datetime, timezone

import psycopg

DATABASE_URL = os.environ["DATABASE_URL"]
INTERVALO = 5
ESPERA_PARAR = 60
PARAR = threading.Event()


def log(*a) -> None:
    print("[supervisor]", *a, flush=True)


def agora() -> datetime:
    return datetime.now(timezone.utc)


class Supervisor:
    def __init__(self) -> None:
        self.db: psycopg.Connection | None = None
        self.motor: subprocess.Popen | None = None
        self.falhas = 0
        self.proxima_tentativa = 0.0
        self.iniciado_em: datetime | None = None

    def conectar(self) -> psycopg.Connection:
        if self.db is None or self.db.closed:
            self.db = psycopg.connect(DATABASE_URL, autocommit=True, connect_timeout=10)
        return self.db

    def ler(self) -> dict | None:
        with self.conectar().cursor() as c:
            c.execute("SELECT to_regclass('public.config') IS NOT NULL")
            if not c.fetchone()[0]:
                return None
            c.execute("SELECT valor FROM config WHERE chave = 'ia'")
            r = c.fetchone()
        return r[0] if r else None

    def registrar(self, acao: str, detalhe: str) -> None:
        with self.conectar().cursor() as c:
            c.execute("SELECT to_regclass('public.ia_registro') IS NOT NULL")
            if c.fetchone()[0]:
                c.execute("INSERT INTO ia_registro (acao, usuario_nome, detalhe) VALUES (%s, %s, %s)", (acao, "Sistema", detalhe))

    def pausar_no_banco(self, motivo: str) -> None:
        with self.conectar().cursor() as c:
            c.execute(
                "UPDATE config SET valor = jsonb_build_object('ativa', false, 'desde', now(), 'desligar_em', null) WHERE chave = 'ia'"
            )
        self.registrar("pausar", motivo)

    def publicar_estado(self, ativa: bool) -> None:
        rodando = self.motor is not None and self.motor.poll() is None
        estado = {
            "supervisor_em": agora().isoformat(),
            "motor_rodando": rodando,
            "motor_desde": self.iniciado_em.isoformat() if rodando and self.iniciado_em else None,
            "ativa": ativa,
            "falhas": self.falhas,
        }
        with self.conectar().cursor() as c:
            c.execute(
                "INSERT INTO config (chave, valor) VALUES ('ia_estado', %s) ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor",
                (json.dumps(estado),),
            )

    def ligar_motor(self) -> None:
        if time.time() < self.proxima_tentativa:
            return
        log("ligando o motor de IA")
        self.motor = subprocess.Popen([sys.executable, "motor.py"])
        self.iniciado_em = agora()

    def parar_motor(self, motivo: str) -> None:
        if self.motor is None or self.motor.poll() is not None:
            self.motor = None
            return
        log(f"pausando o motor ({motivo})")
        self.motor.send_signal(signal.SIGTERM)
        try:
            self.motor.wait(ESPERA_PARAR)
        except subprocess.TimeoutExpired:
            log("o motor não saiu em 60 s; forçando")
            self.motor.kill()
            self.motor.wait()
        log("motor parado")
        self.motor = None
        self.iniciado_em = None

    def passo(self) -> None:
        with self.conectar().cursor() as c:
            c.execute("SELECT to_regclass('public.config') IS NOT NULL")
            if not c.fetchone()[0]:
                self.parar_motor("painel ainda criando as tabelas")
                return
        cfg = self.ler()
        ativa = bool(cfg and cfg.get("ativa"))
        if ativa and cfg.get("desligar_em"):
            try:
                limite = datetime.fromisoformat(str(cfg["desligar_em"]).replace("Z", "+00:00"))
                if agora() >= limite:
                    self.pausar_no_banco("desligamento automático (tempo esgotado)")
                    ativa = False
            except ValueError:
                pass
        if ativa:
            if self.motor is not None and self.motor.poll() is not None:
                codigo = self.motor.returncode
                self.motor = None
                self.falhas += 1
                espera = min(300, 10 * 2 ** min(self.falhas, 5))
                self.proxima_tentativa = time.time() + espera
                log(f"o motor saiu (código {codigo}); nova tentativa em {espera} s")
            if self.motor is None:
                self.ligar_motor()
            elif self.iniciado_em and (agora() - self.iniciado_em).total_seconds() > 600:
                self.falhas = 0
        else:
            self.falhas = 0
            self.proxima_tentativa = 0.0
            self.parar_motor("modo pausa")
        self.publicar_estado(ativa)

    def rodar(self) -> None:
        log("começando (padrão: IA pausada até o painel mandar ligar)")
        while not PARAR.is_set():
            try:
                self.passo()
            except psycopg.Error as e:
                log("banco indisponível:", e)
                try:
                    if self.db is not None:
                        self.db.close()
                except Exception:
                    pass
                self.db = None
            except Exception as e:  # o supervisor não pode cair
                log("erro:", repr(e))
            PARAR.wait(INTERVALO)
        self.parar_motor("contêiner parando")


def main() -> None:
    signal.signal(signal.SIGTERM, lambda *_: PARAR.set())
    signal.signal(signal.SIGINT, lambda *_: PARAR.set())
    Supervisor().rodar()


if __name__ == "__main__":
    main()
