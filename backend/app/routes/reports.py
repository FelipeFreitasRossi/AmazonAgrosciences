from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from pymongo.asynchronous.database import AsyncDatabase

from app.core.exceptions import BadRequestError
from app.database import get_database
from app.services import report_service
from app.services.utils import utcnow

router = APIRouter(prefix="/reports", tags=["Relatórios"])

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _file(content: bytes, name: str) -> Response:
    return Response(content, media_type=XLSX, headers={"Content-Disposition": f'attachment; filename="{name}"'})


@router.get("/estoque.xlsx", summary="Planilha do estoque atual (por produto e por recipiente)")
async def stock(db: AsyncDatabase = Depends(get_database)):
    now = utcnow()
    return _file(await report_service.stock_report(db, now), f"estoque-{now:%Y-%m-%d}.xlsx")


@router.get("/movimentacoes.xlsx", summary="Planilha das movimentações, com filtro de período e tipo")
async def movements(
    date_from: date | None = None,
    date_to: date | None = None,
    type: Literal["entrada", "saida", "transferencia", "remocao"] | None = None,
    db: AsyncDatabase = Depends(get_database),
):
    if date_from and date_to and date_from > date_to:
        raise BadRequestError("A data inicial deve ser anterior à data final.")
    now = utcnow()
    content = await report_service.movements_report(db, now, date_from, date_to, type)
    return _file(content, f"movimentacoes-{now:%Y-%m-%d}.xlsx")
