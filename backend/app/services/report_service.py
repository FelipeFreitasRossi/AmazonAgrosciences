"""Relatórios em Excel (.xlsx) do estoque e das movimentações (busca os dados no banco)."""

from datetime import date, datetime, timedelta
from typing import Any

from pymongo.asynchronous.database import AsyncDatabase

from app.database import collections as col
from app.services import container_service, product_service
from app.services.excel import BRT, MOVEMENT_LABEL, build_movements_workbook, build_stock_workbook

async def stock_report(db: AsyncDatabase, generated_at: datetime) -> bytes:
    products = await product_service.list_products(db)
    containers = await container_service.list_containers(db)
    return build_stock_workbook(products, containers, generated_at)


async def movements_report(
    db: AsyncDatabase,
    generated_at: datetime,
    date_from: date | None,
    date_to: date | None,
    movement_type: str | None,
) -> bytes:
    query: dict[str, Any] = {}
    if movement_type:
        query["type"] = movement_type
    created: dict[str, datetime] = {}
    if date_from:
        created["$gte"] = datetime(date_from.year, date_from.month, date_from.day, tzinfo=BRT)
    if date_to:
        created["$lt"] = datetime(date_to.year, date_to.month, date_to.day, tzinfo=BRT) + timedelta(days=1)
    if created:
        query["created_at"] = created

    movements = await db[col.MOVEMENTS].find(query).sort("created_at", -1).limit(50_000).to_list()
    if date_from and date_to:
        period = f"Período: {date_from:%d/%m/%Y} a {date_to:%d/%m/%Y}"
    elif date_from:
        period = f"A partir de {date_from:%d/%m/%Y}"
    elif date_to:
        period = f"Até {date_to:%d/%m/%Y}"
    else:
        period = "Todo o histórico"
    if movement_type:
        period += f" · somente {MOVEMENT_LABEL.get(movement_type, movement_type).lower()}s"
    return build_movements_workbook(movements, generated_at, period)
