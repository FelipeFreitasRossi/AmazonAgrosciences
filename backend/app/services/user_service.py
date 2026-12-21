"""Usuários do sistema: cadastro, login e regras de segurança dos perfis."""

import asyncio
import logging

from pymongo import ReturnDocument
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError

from app.core.config import get_settings
from app.core.exceptions import AppException, BadRequestError, ConflictError, NotFoundError
from app.core.security import create_token, hash_password, verify_password
from app.database import collections as col
from app.schemas.user import LoginRequest, UserCreate, UserUpdate
from app.services.utils import oid, utcnow, with_id

logger = logging.getLogger(__name__)


def public(user: dict) -> dict:
    data = with_id(user)
    data.pop("password_hash", None)
    return data


async def ensure_initial_users(db: AsyncDatabase) -> None:
    """Cria o administrador inicial (banco sem usuários) e o usuário de demonstração, se configurado."""
    settings = get_settings()
    now = utcnow()
    if await db[col.USERS].count_documents({}) == 0:
        await db[col.USERS].insert_one(
            {
                "name": settings.ADMIN_NAME,
                "email": settings.ADMIN_EMAIL.strip().lower(),
                "role": "admin",
                "password_hash": hash_password(settings.ADMIN_PASSWORD),
                "active": True,
                "created_at": now,
                "updated_at": now,
                "last_login_at": None,
            }
        )
        logger.info("Administrador inicial criado: %s", settings.ADMIN_EMAIL)
        if settings.ADMIN_PASSWORD == "admin123":
            logger.warning("Senha padrão do administrador em uso. Troque-a em Usuários ou pela variável ADMIN_PASSWORD.")

    if settings.demo_enabled:
        email = settings.DEMO_LOGIN_EMAIL.strip().lower()
        # A senha da demonstração é sempre a configurada (o acesso é público por definição)
        await db[col.USERS].update_one(
            {"email": email},
            {
                "$set": {"password_hash": hash_password(settings.DEMO_LOGIN_PASSWORD), "active": True, "updated_at": now},
                "$setOnInsert": {
                    "name": "Demonstração",
                    "email": email,
                    "role": "admin",
                    "created_at": now,
                    "last_login_at": None,
                },
            },
            upsert=True,
        )


async def login(db: AsyncDatabase, data: LoginRequest) -> dict:
    settings = get_settings()
    user = await db[col.USERS].find_one({"email": data.email.strip().lower()})
    if not user or not await asyncio.to_thread(verify_password, data.password, user.get("password_hash", "")):
        raise AppException(401, "E-mail ou senha incorretos.")
    if not user.get("active", True):
        raise AppException(403, "Este usuário está desativado. Fale com um administrador.")

    now = utcnow()
    await db[col.USERS].update_one({"_id": user["_id"]}, {"$set": {"last_login_at": now}})
    user["last_login_at"] = now
    expires = settings.JWT_EXPIRE_HOURS * 3600
    token = create_token({"sub": str(user["_id"]), "role": user["role"]}, settings.JWT_SECRET, expires)
    return {"access_token": token, "token_type": "bearer", "expires_in": expires, "user": public(user)}


async def list_users(db: AsyncDatabase) -> list[dict]:
    users = await db[col.USERS].find().sort("name", 1).to_list()
    return [public(u) for u in users]


async def create_user(db: AsyncDatabase, data: UserCreate) -> dict:
    now = utcnow()
    doc = {
        "name": data.name,
        "email": data.email,
        "role": data.role,
        "password_hash": await asyncio.to_thread(hash_password, data.password),
        "active": True,
        "created_at": now,
        "updated_at": now,
        "last_login_at": None,
    }
    try:
        await db[col.USERS].insert_one(doc)
    except DuplicateKeyError as exc:
        raise ConflictError(f"Já existe um usuário com o e-mail {data.email}.") from exc
    return public(doc)


async def _active_admins(db: AsyncDatabase) -> int:
    return await db[col.USERS].count_documents({"role": "admin", "active": True})


async def update_user(db: AsyncDatabase, user_id: str, data: UserUpdate, current_user: dict) -> dict:
    _id = oid(user_id, "Usuário")
    target = await db[col.USERS].find_one({"_id": _id})
    if not target:
        raise NotFoundError("Usuário não encontrado.")

    changes = {k: v for k, v in data.model_dump(exclude_unset=True).items() if v is not None}
    is_self = target["_id"] == current_user["_id"]
    loses_admin = target["role"] == "admin" and target.get("active", True) and (
        changes.get("role") == "funcionario" or changes.get("active") is False
    )
    if is_self and loses_admin:
        raise BadRequestError("Você não pode tirar o seu próprio acesso de administrador.")
    if loses_admin and await _active_admins(db) <= 1:
        raise BadRequestError("O sistema precisa de pelo menos um administrador ativo.")

    if "password" in changes:
        changes["password_hash"] = await asyncio.to_thread(hash_password, changes.pop("password"))
    if changes:
        changes["updated_at"] = utcnow()
        target = await db[col.USERS].find_one_and_update(
            {"_id": _id}, {"$set": changes}, return_document=ReturnDocument.AFTER
        )
    return public(target)
