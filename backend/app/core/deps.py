"""Dependências de autenticação usadas pelas rotas."""

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings
from app.core.exceptions import AppException
from app.core.security import decode_token
from app.database import collections as col
from app.database import get_database
from app.services.utils import oid

bearer = HTTPBearer(auto_error=False, description="Token obtido em /api/v1/auth/login")


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: AsyncDatabase = Depends(get_database),
) -> dict:
    if credentials is None:
        raise AppException(401, "Faça login para continuar.")
    payload = decode_token(credentials.credentials, get_settings().JWT_SECRET)
    if not payload or "sub" not in payload:
        raise AppException(401, "Sua sessão expirou. Entre novamente.")
    try:
        user_id = oid(payload["sub"], "Usuário")
    except AppException as exc:
        raise AppException(401, "Sessão inválida. Entre novamente.") from exc
    user = await db[col.USERS].find_one({"_id": user_id})
    if not user or not user.get("active", True):
        raise AppException(401, "Usuário sem acesso. Entre novamente.")
    return user


def is_demo_user(user: dict) -> bool:
    settings = get_settings()
    return settings.demo_enabled and user.get("email") == settings.DEMO_LOGIN_EMAIL.strip().lower()


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise AppException(403, "Apenas administradores podem fazer esta alteração.")
    return user


async def require_real_admin(user: dict = Depends(require_admin)) -> dict:
    """Administrador que não seja a conta de demonstração (gestão de usuários)."""
    if is_demo_user(user):
        raise AppException(403, "Na demonstração não é possível alterar usuários.")
    return user
