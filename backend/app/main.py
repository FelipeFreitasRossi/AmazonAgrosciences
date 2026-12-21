import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import get_settings
from app.core.exceptions import AppException, register_exception_handlers
from app.core.logging import setup_logging
from app.database import close_mongo_connection, connect_to_mongo
from app.routes import api_router

settings = get_settings()
setup_logging(settings.LOG_LEVEL)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    logging.getLogger("app").info("Iniciando %s v%s", settings.APP_NAME, settings.APP_VERSION)
    if settings.jwt_secret_generated:
        logging.getLogger("app").warning(
            "JWT_SECRET não definido: um segredo temporário foi gerado. Defina JWT_SECRET para as sessões sobreviverem a reinícios."
        )
    await connect_to_mongo()
    yield
    await close_mongo_connection()


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description="API REST do sistema de gerenciamento de estoque da Amazon Agrosciences.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)
    app.include_router(api_router, prefix=settings.API_V1_PREFIX)

    _mount_frontend(app)
    return app


def _mount_frontend(app: FastAPI) -> None:
    """Em produção, o próprio backend entrega as telas (frontend compilado) no mesmo endereço da API."""
    dist = settings.frontend_dist.resolve()
    index = dist / "index.html"

    if not index.is_file():
        logging.getLogger("app").info("Frontend compilado não encontrado em %s: servindo só a API.", dist)

        @app.get("/", include_in_schema=False)
        async def root() -> dict[str, str]:
            return {"app": settings.APP_NAME, "docs": "/docs", "health": f"{settings.API_V1_PREFIX}/health"}

        return

    if (dist / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa(full_path: str) -> FileResponse:
        if full_path.startswith(settings.API_V1_PREFIX.strip("/") + "/"):
            raise AppException(404, "Rota da API não encontrada.")
        candidate = (dist / full_path).resolve()
        # Arquivos da pasta (favicon etc.); qualquer outra rota abre o aplicativo (React Router)
        if full_path and candidate.is_file() and candidate.is_relative_to(dist):
            return FileResponse(candidate)
        return FileResponse(index, headers={"Cache-Control": "no-cache"})


app = create_app()
