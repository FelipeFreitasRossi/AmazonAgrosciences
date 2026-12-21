"""Configurações da aplicação carregadas a partir de variáveis de ambiente (.env)."""

import secrets
from functools import lru_cache
from pathlib import Path
from typing import ClassVar

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Aplicação
    APP_NAME: str = "Amazon Agrosciences - Gestão de Estoque"
    # Versão do código (não vem do .env, para refletir sempre o que está instalado)
    APP_VERSION: ClassVar[str] = "1.0.0"
    ENVIRONMENT: str = "development"
    API_V1_PREFIX: str = "/api/v1"
    LOG_LEVEL: str = "INFO"

    # MongoDB
    MONGODB_URI: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = "amazon_agrosciences"
    MONGODB_TIMEOUT_MS: int = 5000

    # CORS: origens separadas por vírgula
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Autenticação
    JWT_SECRET: str = "dev-inseguro-troque-em-producao"
    JWT_EXPIRE_HOURS: int = 12
    # Interno: True quando o segredo foi gerado na inicialização (sem JWT_SECRET definido)
    jwt_secret_generated: bool = False

    # Administrador criado automaticamente quando ainda não há usuários
    ADMIN_NAME: str = "Administrador"
    ADMIN_EMAIL: str = "admin@amazonagro.com"
    ADMIN_PASSWORD: str = "admin123"

    # Acesso de demonstração (opcional): se preenchido, a tela de login mostra o botão
    # "Entrar como demonstração" com estes dados. Use só em ambientes de apresentação.
    DEMO_LOGIN_EMAIL: str = ""
    DEMO_LOGIN_PASSWORD: str = ""

    # Pasta com o frontend compilado (npm run build). Vazio = frontend/dist ao lado do backend.
    FRONTEND_DIST: str = ""

    # Variáveis criadas vazias na hospedagem não podem deixar o sistema sem administrador
    @field_validator("ADMIN_NAME", "ADMIN_EMAIL", "ADMIN_PASSWORD", "JWT_SECRET", mode="before")
    @classmethod
    def _empty_means_default(cls, value: object, info):  # type: ignore[no-untyped-def]
        if isinstance(value, str) and not value.strip():
            return cls.model_fields[info.field_name].default
        return value.strip() if isinstance(value, str) and info.field_name == "ADMIN_EMAIL" else value

    @model_validator(mode="after")
    def _safe_jwt_secret(self) -> "Settings":
        # Fora do desenvolvimento, o segredo conhecido do código permitiria forjar sessões:
        # gera um aleatório (as sessões só caem quando o servidor reinicia).
        if not self.is_development and self.JWT_SECRET.startswith("dev-"):
            self.JWT_SECRET = secrets.token_urlsafe(48)
            self.jwt_secret_generated = True
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def is_development(self) -> bool:
        return self.ENVIRONMENT.lower() == "development"

    @property
    def demo_enabled(self) -> bool:
        return bool(self.DEMO_LOGIN_EMAIL and self.DEMO_LOGIN_PASSWORD)

    @property
    def frontend_dist(self) -> Path:
        return Path(self.FRONTEND_DIST) if self.FRONTEND_DIST else BASE_DIR.parent / "frontend" / "dist"


@lru_cache
def get_settings() -> Settings:
    return Settings()
