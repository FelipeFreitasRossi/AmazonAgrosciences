"""Apaga TODOS os dados do banco do sistema.

Na próxima vez que o backend iniciar, ele recria a estrutura padrão:
tipos de recipiente e o Galpão 01 desenhado igual ao quadro da fábrica, vazio.

Uso (dentro da pasta backend, com o ambiente virtual ativo):
    python -m app.scripts.reset_database
"""

import sys
from pathlib import Path

# Permite rodar também como arquivo (ex.: botão "Run" do VS Code), não só com "python -m"
BACKEND_DIR = Path(__file__).resolve().parents[2]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from pymongo import MongoClient  # noqa: E402
from pymongo.errors import PyMongoError

from app.core.config import get_settings  # noqa: E402


def main() -> int:
    settings = get_settings()
    print("=" * 64)
    print(" ATENÇÃO: isto apaga TODOS os dados do sistema")
    print(f" Banco: {settings.MONGODB_DB_NAME}")
    print(" Produtos, recipientes, movimentações e galpões serão removidos.")
    print("=" * 64)
    answer = input('Para confirmar, digite APAGAR e pressione Enter: ').strip()
    if answer != "APAGAR":
        print("Cancelado. Nada foi apagado.")
        return 1

    try:
        client = MongoClient(settings.MONGODB_URI, serverSelectionTimeoutMS=settings.MONGODB_TIMEOUT_MS)
        client.drop_database(settings.MONGODB_DB_NAME)
        client.close()
    except PyMongoError as exc:
        print(f"Não foi possível conectar ao MongoDB: {exc}")
        return 2

    print("Banco apagado. Inicie (ou reinicie) o backend para recriar a planta padrão vazia.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
