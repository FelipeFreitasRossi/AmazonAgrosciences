"""Montagem das planilhas Excel (.xlsx). Só depende do openpyxl, para ser testável isoladamente."""

import io
from datetime import datetime, timedelta, timezone
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.worksheet import Worksheet

# Horário de Brasília (sem horário de verão desde 2019)
BRT = timezone(timedelta(hours=-3))

BRAND = "14523D"
HEADER_FILL = PatternFill("solid", fgColor=BRAND)
TITLE_FONT = Font(bold=True, size=14, color=BRAND)
HEADER_FONT = Font(bold=True, color="FFFFFF")
THIN = Side(style="thin", color="D5DDD9")
BORDER = Border(bottom=THIN)
LITERS = '#,##0.0" L"'
PERCENT = '0.0"%"'
DATE = "DD/MM/YYYY"
DATETIME = "DD/MM/YYYY HH:MM"

MOVEMENT_LABEL = {"entrada": "Entrada", "saida": "Saída", "transferencia": "Transferência", "remocao": "Remoção"}


def _local(value: Any) -> Any:
    """Datas do banco (UTC) para horário de Brasília, sem fuso (o Excel não aceita fuso)."""
    if isinstance(value, datetime):
        aware = value if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return aware.astimezone(BRT).replace(tzinfo=None)
    return value


def _sheet(ws: Worksheet, title: str, subtitle: str, headers: list[tuple[str, int, str | None]], rows: list[list[Any]]) -> None:
    """Planilha com título, cabeçalho verde fixo, filtros e formatos por coluna."""
    ws["A1"] = title
    ws["A1"].font = TITLE_FONT
    ws["A2"] = subtitle
    ws["A2"].font = Font(italic=True, color="56665E")

    header_row = 4
    for index, (label, width, _fmt) in enumerate(headers, start=1):
        cell = ws.cell(row=header_row, column=index, value=label)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(vertical="center", wrap_text=True)
        ws.column_dimensions[get_column_letter(index)].width = width
    ws.row_dimensions[header_row].height = 22

    for r, row in enumerate(rows, start=header_row + 1):
        for c, value in enumerate(row, start=1):
            cell = ws.cell(row=r, column=c, value=_local(value))
            fmt = headers[c - 1][2]
            if fmt:
                cell.number_format = fmt
            cell.border = BORDER

    last = header_row + max(len(rows), 1)
    ws.auto_filter.ref = f"A{header_row}:{get_column_letter(len(headers))}{last}"
    ws.freeze_panes = ws.cell(row=header_row + 1, column=1)


def build_stock_workbook(products: list[dict], containers: list[dict], generated_at: datetime) -> bytes:
    wb = Workbook()
    stamp = f"Gerado em {_local(generated_at):%d/%m/%Y %H:%M} (horário de Brasília)"

    summary = wb.active
    summary.title = "Resumo por produto"
    rows = []
    for p in products:
        minimum = p.get("min_stock_l") or 0
        if p["total_volume_l"] <= 0:
            status = "Sem estoque"
        elif minimum and p["total_volume_l"] < minimum:
            status = "Estoque baixo"
        else:
            status = "Em estoque"
        rows.append(
            [p["code"], p["name"], p["category"], p.get("composition"), p["containers_count"], p["total_volume_l"], minimum or None, status]
        )
    _sheet(
        summary,
        "Amazon Agrosciences · Estoque por produto",
        stamp,
        [
            ("Código", 12, None),
            ("Produto", 34, None),
            ("Categoria", 18, None),
            ("Composição", 26, None),
            ("Recipientes", 12, "0"),
            ("Volume em estoque", 18, LITERS),
            ("Estoque mínimo", 16, LITERS),
            ("Situação", 15, None),
        ],
        rows,
    )
    total_row = 5 + len(rows)
    summary.cell(row=total_row, column=4, value="Total").font = Font(bold=True)
    for column, fmt in ((5, "0"), (6, LITERS)):
        letter = get_column_letter(column)
        cell = summary.cell(row=total_row, column=column, value=f"=SUM({letter}5:{letter}{total_row - 1})" if rows else 0)
        cell.number_format = fmt
        cell.font = Font(bold=True)

    detail = wb.create_sheet("Recipientes")
    _sheet(
        detail,
        "Amazon Agrosciences · Recipientes armazenados",
        stamp,
        [
            ("Recipiente", 13, None),
            ("Tipo", 12, None),
            ("Produto", 32, None),
            ("Galpão", 14, None),
            ("Setor", 8, None),
            ("Posição", 14, None),
            ("Volume", 13, LITERS),
            ("Capacidade", 13, LITERS),
            ("% cheio", 10, PERCENT),
            ("Lote", 14, None),
            ("Fabricação", 12, DATE),
            ("Validade", 12, DATE),
        ],
        [
            [
                c["code"],
                c["type_name"],
                c["product_name"],
                c["warehouse_name"],
                c["sector_code"],
                c["location_code"],
                c["volume_l"],
                c["capacity_l"],
                c["fill_pct"],
                c.get("lot"),
                c.get("manufacture_date"),
                c.get("expiry_date"),
            ]
            for c in containers
        ],
    )
    return _save(wb)


def build_movements_workbook(movements: list[dict], generated_at: datetime, period: str) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Movimentações"
    _sheet(
        ws,
        "Amazon Agrosciences · Movimentações do estoque",
        f"{period} · gerado em {_local(generated_at):%d/%m/%Y %H:%M} (horário de Brasília)",
        [
            ("Data e hora", 17, DATETIME),
            ("Tipo", 14, None),
            ("Produto", 32, None),
            ("Recipiente", 13, None),
            ("Quantidade", 13, LITERS),
            ("Origem", 14, None),
            ("Destino", 14, None),
            ("Responsável", 20, None),
            ("Observação", 36, None),
        ],
        [
            [
                m["created_at"],
                MOVEMENT_LABEL.get(m["type"], m["type"]),
                m["product_name"],
                m["container_code"],
                m["volume_l"],
                m.get("from_location"),
                m.get("to_location"),
                m["performed_by"],
                m.get("notes"),
            ]
            for m in movements
        ],
    )
    return _save(wb)


def _save(wb: Workbook) -> bytes:
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()
