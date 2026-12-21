from fastapi import APIRouter, Depends, status
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings
from app.core.deps import get_current_user, is_demo_user, require_admin, require_real_admin
from app.database import get_database
from app.schemas.user import AuthConfig, LoginRequest, TokenResponse, UserCreate, UserOut, UserUpdate
from app.services import user_service

router = APIRouter(prefix="/auth", tags=["Acesso"])
users_router = APIRouter(prefix="/users", tags=["Usuários"], dependencies=[Depends(require_admin)])


@router.get("/config", response_model=AuthConfig, summary="Informações públicas da tela de login")
async def auth_config():
    settings = get_settings()
    if settings.demo_enabled:
        return {"demo_enabled": True, "demo_email": settings.DEMO_LOGIN_EMAIL, "demo_password": settings.DEMO_LOGIN_PASSWORD}
    return {"demo_enabled": False}


@router.post("/login", response_model=TokenResponse, summary="Entrar com e-mail e senha")
async def login(data: LoginRequest, db: AsyncDatabase = Depends(get_database)):
    result = await user_service.login(db, data)
    result["user"]["is_demo"] = is_demo_user(result["user"])
    return result


@router.get("/me", response_model=UserOut, summary="Usuário da sessão atual")
async def me(user: dict = Depends(get_current_user)):
    return {**user_service.public(user), "is_demo": is_demo_user(user)}


@users_router.get("", response_model=list[UserOut])
async def list_users(db: AsyncDatabase = Depends(get_database)):
    return await user_service.list_users(db)


@users_router.post(
    "", response_model=UserOut, status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_real_admin)]
)
async def create_user(data: UserCreate, db: AsyncDatabase = Depends(get_database)):
    return await user_service.create_user(db, data)


@users_router.patch("/{user_id}", response_model=UserOut)
async def update_user(
    user_id: str,
    data: UserUpdate,
    db: AsyncDatabase = Depends(get_database),
    current: dict = Depends(require_real_admin),
):
    return await user_service.update_user(db, user_id, data, current)
