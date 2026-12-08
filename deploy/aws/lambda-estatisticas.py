import hmac
import json
import os
import math
import re


def lambda_handler(event, context):
    segredo = os.environ.get("READCONNECT_LAMBDA_SECRET", "")
    headers = {str(k).lower(): str(v) for k, v in (event.get("headers") or {}).items()}
    if len(segredo) < 32 or not hmac.compare_digest(headers.get("x-readconnect-key", ""), segredo):
        return resposta(403, {"erro": "Acesso negado."})
    try:
        body = event.get("body", "{}")
        if event.get("isBase64Encoded"):
            return resposta(400, {"erro": "Corpo deve ser JSON."})
        dados = json.loads(body) if isinstance(body, str) else body
        texto = dados.get("texto") if isinstance(dados, dict) else None
        if not isinstance(texto, str) or len(texto) > 20000:
            return resposta(400, {"erro": "Informe texto de até 20000 caracteres."})
        palavras = len(re.findall(r"\S+", texto.strip()))
        return resposta(200, {
            "palavras": palavras,
            "caracteres": len(texto),
            "minutosLeitura": math.ceil(palavras / 200)
        })
    except (ValueError, TypeError):
        return resposta(400, {"erro": "JSON inválido."})


def resposta(status, body):
    return {
        "statusCode": status,
        "headers": {"Content-Type": "application/json", "Cache-Control": "no-store"},
        "body": json.dumps(body, ensure_ascii=False)
    }
