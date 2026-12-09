from datetime import datetime
from typing import Literal

from pydantic import Field

from app.schemas.common import Code, LongText, Name, ObjectIdStr, Schema, ShortText


PlanTemplate = Literal["blank", "factory", "copy"]


class WarehouseCreate(Schema):
    code: Code = Field(description="Código do galpão, ex.: G01")
    name: Name
    description: LongText = None
    template: PlanTemplate = Field(
        default="blank",
        description="Como começar a planta: blank = quadro em branco, factory = modelo do quadro da fábrica, "
        "copy = copiar blocos e desenho de outro galpão (sem os recipientes)",
    )
    copy_from_id: str | None = Field(default=None, description="Galpão de origem quando template = copy")


class WarehouseUpdate(Schema):
    code: Code | None = None
    name: Name | None = None
    description: LongText = None


class SectorCreate(Schema):
    code: Code = Field(description="Código do setor/área, ex.: A")
    name: ShortText = None
    rows: int = Field(default=4, ge=1, le=26, description="Linhas da grade de posições")
    cols: int = Field(default=8, ge=1, le=40, description="Colunas da grade de posições")
    x: float | None = Field(default=None, ge=0, le=200, description="Posição na planta (vazio = automático)")
    y: float | None = Field(default=None, ge=0, le=200)


class SectorUpdate(Schema):
    name: ShortText = None
    rows: int | None = Field(default=None, ge=1, le=26)
    cols: int | None = Field(default=None, ge=1, le=40)


class SectorOut(Schema):
    id: ObjectIdStr
    warehouse_id: ObjectIdStr
    code: str
    name: str | None = None
    rows: int
    cols: int
    x: float | None = None
    y: float | None = None
    positions_total: int
    positions_used: int = 0
    created_at: datetime


# ---------------------------------------------------------------- planta (layout)

AnnotationType = Literal["label", "aisle", "area", "icon"]
IconName = Literal["box", "fire", "max3", "door", "forklift", "warning"]


class Annotation(Schema):
    """Elemento desenhado na planta: etiqueta de texto, corredor, área tracejada ou ícone.

    Coordenadas em "unidades de posição": 1 unidade = tamanho de uma posição da grade.
    """

    id: str = Field(min_length=1, max_length=40)
    type: AnnotationType
    x: float = Field(ge=0, le=200)
    y: float = Field(ge=0, le=200)
    w: float = Field(default=4, gt=0, le=200)
    h: float = Field(default=1, gt=0, le=200)
    text: ShortText = None
    icon: IconName | None = None


class SectorPosition(Schema):
    id: str
    x: float = Field(ge=0, le=200)
    y: float = Field(ge=0, le=200)


class LayoutUpdate(Schema):
    plan_width: int = Field(ge=10, le=200)
    plan_height: int = Field(ge=8, le=200)
    sectors: list[SectorPosition] = Field(default_factory=list, max_length=200)
    annotations: list[Annotation] = Field(default_factory=list, max_length=300)


class WarehouseOut(Schema):
    id: ObjectIdStr
    code: str
    name: str
    description: str | None = None
    sectors: list[SectorOut] = []
    positions_total: int = 0
    positions_used: int = 0
    total_volume_l: float = 0
    plan_width: int = 34
    plan_height: int = 22
    annotations: list[Annotation] = []
    created_at: datetime
    updated_at: datetime
