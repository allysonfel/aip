"""Utilidades do motor: log sem endereços nem senhas, e decifragem do endereço das câmeras."""

from __future__ import annotations

import base64
import os
import re
import sys
import time

_URL = re.compile(r"(?i)\b(rtsps?|rtmps?|https?|srt|udp)://[^\s'\"]+")
_SENHA = re.compile(r"(?i)(senha|password|pass|pwd|token)=\S+")


def mascarar(texto: str) -> str:
    """Tira de qualquer texto os endereços de vídeo e o que parece senha."""
    return _SENHA.sub(r"\1=***", _URL.sub("<endereço oculto>", str(texto)))


def log(*partes) -> None:
    linha = " ".join(str(p) for p in partes)
    sys.stdout.write(time.strftime("%H:%M:%S ") + mascarar(linha) + "\n")
    sys.stdout.flush()


def decifrar(cifrado: str | None) -> str | None:
    """Formato gravado pelo painel: v1.<iv base64>.<cifra+tag base64>, AES-256-GCM."""
    if not cifrado:
        return None
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    chave = bytes.fromhex(os.environ["FUNDAC_CRIPTO_CHAVE"])
    versao, iv, dados = cifrado.split(".")
    if versao != "v1":
        raise ValueError("versão de cifra desconhecida")
    return AESGCM(chave).decrypt(base64.b64decode(iv), base64.b64decode(dados), None).decode()
