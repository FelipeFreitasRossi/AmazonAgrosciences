"""Configuração: variáveis vazias na hospedagem e segredo das sessões."""

from app.core.config import Settings


def make(**env: str) -> Settings:
    return Settings(_env_file=None, **env)


def test_empty_admin_variables_fall_back_to_defaults():
    s = make(ADMIN_EMAIL="  ", ADMIN_PASSWORD="", ADMIN_NAME="")
    assert s.ADMIN_EMAIL == "admin@amazonagro.com"
    assert s.ADMIN_PASSWORD == "admin123"
    assert s.ADMIN_NAME == "Administrador"


def test_admin_email_is_trimmed():
    assert make(ADMIN_EMAIL="  chefe@empresa.com ").ADMIN_EMAIL == "chefe@empresa.com"


def test_default_secret_is_kept_in_development():
    s = make(ENVIRONMENT="development")
    assert s.JWT_SECRET.startswith("dev-")
    assert s.jwt_secret_generated is False


def test_default_secret_is_replaced_in_production():
    a = make(ENVIRONMENT="production")
    b = make(ENVIRONMENT="production", JWT_SECRET="")
    assert not a.JWT_SECRET.startswith("dev-") and len(a.JWT_SECRET) >= 40
    assert a.jwt_secret_generated and b.jwt_secret_generated
    assert a.JWT_SECRET != b.JWT_SECRET


def test_custom_secret_is_used_in_production():
    s = make(ENVIRONMENT="production", JWT_SECRET="meu-segredo-bem-grande-123")
    assert s.JWT_SECRET == "meu-segredo-bem-grande-123"
    assert s.jwt_secret_generated is False


def test_demo_only_with_both_values():
    assert make(DEMO_LOGIN_EMAIL="demo@x.com").demo_enabled is False
    assert make(DEMO_LOGIN_EMAIL="demo@x.com", DEMO_LOGIN_PASSWORD="demo1234").demo_enabled is True
