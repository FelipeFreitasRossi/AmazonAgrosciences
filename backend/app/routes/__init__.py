"""Agrega todos os routers da API v1. Novos módulos são registrados aqui."""

from fastapi import APIRouter, Depends

from app.core.deps import get_current_user
from app.routes import auth, catalog, containers, health, products, reports, warehouses

api_router = APIRouter()

# Públicas: status do sistema e login
api_router.include_router(health.router)
api_router.include_router(auth.router)

# Exigem login (as ações de administrador são marcadas em cada rota)
protected = [Depends(get_current_user)]
api_router.include_router(auth.users_router)
api_router.include_router(catalog.dashboard_router, dependencies=protected)
api_router.include_router(products.router, dependencies=protected)
api_router.include_router(warehouses.router, dependencies=protected)
api_router.include_router(warehouses.sectors_router, dependencies=protected)
api_router.include_router(containers.router, dependencies=protected)
api_router.include_router(catalog.container_types_router, dependencies=protected)
api_router.include_router(catalog.movements_router, dependencies=protected)
api_router.include_router(reports.router, dependencies=protected)
