import io
from datetime import datetime, timezone

from openpyxl import load_workbook

from app.services.excel import build_movements_workbook, build_stock_workbook

NOW = datetime(2026, 12, 20, 14, 30, tzinfo=timezone.utc)


def test_planilha_de_estoque():
    products = [
        {"code": "FOL-001", "name": "Foliar Cálcio + Boro", "category": "Foliar", "composition": "Ca 10%",
         "containers_count": 2, "total_volume_l": 1500.0, "min_stock_l": 3000},
        {"code": "NPK-010", "name": "NPK 10-10-10", "category": "NPK", "composition": None,
         "containers_count": 0, "total_volume_l": 0.0, "min_stock_l": 0},
    ]
    containers = [
        {"code": "IBC-0001", "type_name": "Container IBC", "product_name": "Foliar Cálcio + Boro",
         "warehouse_name": "Galpão 01", "sector_code": "A", "location_code": "G01-A-07", "volume_l": 1000.0,
         "capacity_l": 1000.0, "fill_pct": 100.0, "lot": "L2611-123", "manufacture_date": None,
         "expiry_date": datetime(2027, 6, 30, tzinfo=timezone.utc)},
    ]
    wb = load_workbook(io.BytesIO(build_stock_workbook(products, containers, NOW)))
    assert wb.sheetnames == ["Resumo por produto", "Recipientes"]
    resumo = wb["Resumo por produto"]
    assert resumo["A1"].value.startswith("Amazon Agrosciences")
    assert "11:30" in resumo["A2"].value  # 14:30 UTC = 11:30 em Brasília
    assert resumo["A5"].value == "FOL-001" and resumo["H5"].value == "Estoque baixo"
    assert resumo["H6"].value == "Sem estoque"
    assert resumo["F7"].value == "=SUM(F5:F6)"
    assert resumo.freeze_panes == "A5"
    rec = wb["Recipientes"]
    assert rec["F5"].value == "G01-A-07"
    assert rec["L5"].value.year == 2027 and rec["L5"].value.tzinfo is None


def test_planilha_de_movimentacoes():
    movements = [
        {"created_at": NOW, "type": "saida", "product_name": "Foliar", "container_code": "IBC-0001",
         "volume_l": 200.0, "from_location": "G01-A-07", "to_location": None, "performed_by": "Ana", "notes": "Pedido 12"},
    ]
    wb = load_workbook(io.BytesIO(build_movements_workbook(movements, NOW, "Todo o histórico")))
    ws = wb["Movimentações"]
    assert ws["B5"].value == "Saída"
    assert ws["A5"].value == datetime(2026, 12, 20, 11, 30)
    assert ws.auto_filter.ref == "A4:I5"


def test_planilhas_vazias_nao_quebram():
    assert build_stock_workbook([], [], NOW)[:2] == b"PK"
    assert build_movements_workbook([], NOW, "Todo o histórico")[:2] == b"PK"
