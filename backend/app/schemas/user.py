from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, Field, StringConstraints

from app.schemas.common import Name, ObjectIdStr, Schema

Role = Literal["admin", "funcionario"]

# Validação simples de e-mail (sem dependências extras), guardado em minúsculas
Email = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=5, max_length=120, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"),
    AfterValidator(str.lower),
]
Password = Annotated[str, StringConstraints(min_length=6, max_length=128)]


class LoginRequest(Schema):
    email: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    password: Annotated[str, StringConstraints(min_length=1, max_length=128)]


class UserCreate(Schema):
    name: Name
    email: Email
    role: Role = "funcionario"
    password: Password


class UserUpdate(Schema):
    name: Name | None = None
    role: Role | None = None
    active: bool | None = None
    password: Password | None = Field(default=None, description="Preencha só para trocar a senha")


class UserOut(Schema):
    id: ObjectIdStr
    name: str
    email: str
    role: Role
    active: bool = True
    created_at: datetime
    last_login_at: datetime | None = None
    is_demo: bool = False


class TokenResponse(Schema):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


class AuthConfig(Schema):
    """Informações públicas para a tela de login."""

    demo_enabled: bool
    demo_email: str | None = None
    demo_password: str | None = None
