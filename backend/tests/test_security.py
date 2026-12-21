import time

from app.core.security import create_token, decode_token, hash_password, verify_password

SECRET = "segredo-de-teste"


def test_senha_correta_e_incorreta():
    stored = hash_password("minha-senha")
    assert stored.startswith("pbkdf2_sha256$")
    assert "minha-senha" not in stored
    assert verify_password("minha-senha", stored)
    assert not verify_password("outra-senha", stored)


def test_mesma_senha_gera_hashes_diferentes():
    assert hash_password("abc123") != hash_password("abc123")


def test_hash_invalido_nao_quebra():
    assert not verify_password("x", "texto-qualquer")


def test_token_valido():
    token = create_token({"sub": "123", "role": "admin"}, SECRET, 60)
    payload = decode_token(token, SECRET)
    assert payload and payload["sub"] == "123" and payload["role"] == "admin"


def test_token_com_segredo_errado_ou_alterado():
    token = create_token({"sub": "123", "role": "funcionario"}, SECRET, 60)
    assert decode_token(token, "outro-segredo") is None
    header, payload, signature = token.split(".")
    forged = create_token({"sub": "123", "role": "admin"}, SECRET, 60).split(".")[1]
    assert decode_token(f"{header}.{forged}.{signature}", SECRET) is None
    assert decode_token("lixo", SECRET) is None


def test_token_expirado():
    token = create_token({"sub": "1"}, SECRET, -1)
    time.sleep(0.01)
    assert decode_token(token, SECRET) is None
