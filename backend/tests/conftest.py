import sys
from pathlib import Path

# Permite "import app..." ao rodar "pytest" de dentro da pasta backend
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
