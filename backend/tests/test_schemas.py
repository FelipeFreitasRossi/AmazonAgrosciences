import pytest
from pydantic import ValidationError

from app.schemas.user import UserCreate, UserUpdate
from app.schemas.warehouse import WarehouseCreate


def test_email_normalizado_e_validado():
    user = UserCreate(name="Ana Souza", email="  Ana.Souza@Empresa.COM ", password="123456")
    assert user.email == "ana.souza@empresa.com"
    assert user.role == "funcionario"
    with pytest.raises(ValidationError):
        UserCreate(name="Ana", email="sem-arroba", password="123456")


def test_senha_minima():
    with pytest.raises(ValidationError):
        UserCreate(name="Ana", email="ana@x.com", password="123")
    with pytest.raises(ValidationError):
        UserUpdate(password="12")


def test_modelo_de_planta_do_galpao():
    w = WarehouseCreate(code="g02", name="Galpão 02", template="copy", copy_from_id="abc")
    assert w.code == "G02"
    assert w.model_dump(exclude={"template", "copy_from_id"}) == {"code": "G02", "name": "Galpão 02", "description": None}
    with pytest.raises(ValidationError):
        WarehouseCreate(code="G03", name="Galpão 03", template="inexistente")
