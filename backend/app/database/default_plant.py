"""Planta padrão: o Galpão 01 desenhado igual ao quadro da fábrica (foto da planta real).

Criada automaticamente, VAZIA (sem recipientes), quando o banco ainda não tem nenhum galpão.
O mapa vai sendo ocupado conforme as entradas são registradas no sistema.

Coordenadas em "unidades de posição": 1 unidade = tamanho de um quadrado da grade.
"""

import logging
from datetime import datetime, timezone

from pymongo.asynchronous.database import AsyncDatabase

from app.database import collections as col

logger = logging.getLogger(__name__)

PLAN_WIDTH = 21
PLAN_HEIGHT = 14

# (código, nome, linhas, colunas, x, y)
SECTORS = [
    ("A", "Bloco superior", 3, 5, 3.3, 0.5),
    ("B", "Bloco lateral esquerdo", 6, 3, 0.3, 3.95),
    ("C", "Bloco inferior", 4, 5, 3.3, 8.95),
    ("D", "Estoque de matéria-prima", 3, 4, 11.6, 0.5),
    ("E", "Coluna da direita", 3, 2, 17.1, 0.5),
    ("F", "Envase / PCP", 5, 7, 12.1, 7.3),
]

ANNOTATIONS = [
    # Lado esquerdo: caixas de 1 L (topo) e de 5 L (embaixo)
    {"id": "caixas-1l-icone", "type": "icon", "icon": "box", "x": 1.0, "y": 0.7, "w": 1.4, "h": 1.3},
    {"id": "caixas-1l", "type": "label", "text": "Caixas 1 L", "x": 0.3, "y": 2.35, "w": 2.7, "h": 0.95},
    {"id": "caixas-5l", "type": "label", "text": "Caixas 5 L", "x": 0.3, "y": 10.4, "w": 2.7, "h": 0.95},
    {"id": "caixas-5l-icone", "type": "icon", "icon": "box", "x": 1.0, "y": 11.65, "w": 1.4, "h": 1.3},
    # Centro: etiqueta da matéria-prima, corredor amarelo e envase
    {"id": "materia-prima", "type": "label", "text": "Estoque de\nmatéria prima", "x": 8.55, "y": 0.5, "w": 2.9, "h": 1.3},
    {"id": "corredor", "type": "aisle", "x": 8.9, "y": 2.9, "w": 0.9, "h": 5.0},
    {"id": "envase", "type": "label", "text": "Envase / PCP", "x": 8.8, "y": 8.2, "w": 2.9, "h": 0.95},
    # Direita: extintor ao lado da matéria-prima e faixa amarela na borda
    {"id": "extintor", "type": "icon", "icon": "fire", "x": 15.85, "y": 1.3, "w": 0.75, "h": 0.95},
    {"id": "faixa-direita", "type": "aisle", "x": 19.6, "y": 3.9, "w": 0.35, "h": 4.6},
    # Adesivos "MAX 3" (empilhamento máximo) dentro das posições, como no quadro
    {"id": "max3-inferior", "type": "icon", "icon": "max3", "x": 5.6, "y": 12.25, "w": 0.65, "h": 0.65},
    {"id": "max3-envase", "type": "icon", "icon": "max3", "x": 16.4, "y": 10.6, "w": 0.65, "h": 0.65},
]


def _sector_docs(warehouse_id, now: datetime) -> list[dict]:
    return [
        {
            "warehouse_id": warehouse_id,
            "code": code,
            "name": name,
            "rows": rows,
            "cols": cols,
            "x": x,
            "y": y,
            "created_at": now,
            "updated_at": now,
        }
        for code, name, rows, cols, x, y in SECTORS
    ]


def _layout_fields() -> dict:
    return {
        "plan_width": PLAN_WIDTH,
        "plan_height": PLAN_HEIGHT,
        "annotations": [{"text": None, "icon": None, **item} for item in ANNOTATIONS],
    }


async def seed_default_plant(db: AsyncDatabase) -> None:
    """Garante o Galpão 01 com a planta da fábrica.

    - Banco sem galpões: cria o Galpão 01 com a planta, vazio.
    - G01 existe, mas está vazio (nunca recebeu recipientes) e sem planta desenhada:
      substitui os blocos dele pela planta da fábrica.
    - Em qualquer outro caso (G01 com recipientes ou já desenhado) nada é alterado.
    """
    now = datetime.now(timezone.utc)
    existing = await db[col.WAREHOUSES].find_one({"code": "G01"})

    if existing is None:
        if await db[col.WAREHOUSES].count_documents({}) > 0:
            return  # há outros galpões cadastrados pelo usuário: não interfere
        result = await db[col.WAREHOUSES].insert_one(
            {
                "code": "G01",
                "name": "Galpão 01",
                "description": "Planta conforme o quadro da fábrica",
                **_layout_fields(),
                "created_at": now,
                "updated_at": now,
            }
        )
        await db[col.SECTORS].insert_many(_sector_docs(result.inserted_id, now))
        logger.info("Planta padrão criada: Galpão 01 com %d blocos, vazia.", len(SECTORS))
        return

    if existing.get("annotations"):
        return  # já tem planta desenhada

    sector_ids = await db[col.SECTORS].distinct("_id", {"warehouse_id": existing["_id"]})
    if sector_ids and await db[col.CONTAINERS].count_documents({"sector_id": {"$in": sector_ids}}, limit=1):
        return  # já recebeu recipientes: preserva os dados

    await db[col.SECTORS].delete_many({"warehouse_id": existing["_id"]})
    await db[col.SECTORS].insert_many(_sector_docs(existing["_id"], now))
    await db[col.WAREHOUSES].update_one(
        {"_id": existing["_id"]},
        {"$set": {**_layout_fields(), "updated_at": now}},
    )
    logger.info("Planta padrão aplicada ao Galpão 01 (estava vazio e sem planta desenhada).")
