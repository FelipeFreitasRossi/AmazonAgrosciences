# Amazon Agrosciences — Sistema de Gerenciamento de Estoque

Sistema web para gestão dos produtos armazenados nos galpões da Amazon Agrosciences,
com localização hierárquica: **Galpão → Setor/Área → Posição → Recipiente (IBC, barril...)**.

## Stack

| Camada    | Tecnologias                                                        |
|-----------|--------------------------------------------------------------------|
| Frontend  | React 19, TypeScript, Vite, CSS Modules, Lucide React              |
| Backend   | Python 3.11+, FastAPI, Pydantic v2, pydantic-settings, Uvicorn     |
| Banco     | MongoDB, via API assíncrona oficial do PyMongo (`AsyncMongoClient`) |

> O Motor foi descontinuado pelo MongoDB; a API assíncrona do PyMongo é a substituta oficial.

## Módulos disponíveis

| Tela              | O que faz                                                                                       |
|-------------------|--------------------------------------------------------------------------------------------------|
| **Dashboard**     | Produtos, recipientes, volume total, ocupação, estoque baixo, validade próxima, últimas movimentações |
| **Mapa do estoque** | Planta de cada galpão no estilo do quadro da fábrica: blocos de grade posicionados livremente, ímãs coloridos por produto (quadrado = IBC, redondo = barril), anel com o nível, etiquetas, corredor e ícones. Busca "onde está?" destaca no mapa. **Editar planta** permite arrastar tudo |
| **Produtos**      | Cadastro de fertilizantes: código, nome, categoria, composição, densidade, pH, risco, armazenamento, estoque mínimo e cor no mapa |
| **Movimentações** | Histórico de entradas, saídas, transferências e remoções, com responsável e horário |
| **Galpões**       | Cadastro de galpões e setores (linhas × colunas de posições), sem precisar mexer no código |

### Fluxo do dia a dia

1. **Galpões** → cadastre o galpão e os setores (ex.: Setor A com 4 linhas × 8 colunas = 32 posições).
2. **Produtos** → cadastre o fertilizante. Ao salvar, o sistema oferece "Armazenar agora".
3. **Mapa** → clique numa posição livre, informe produto, tipo (IBC/barril), litros, lote e validade.
4. Para achar algo, digite na busca do mapa (produto, código do IBC, lote ou posição como `G01-A-07`).
5. Clique num recipiente para registrar entrada, saída, transferência ou remoção.

O código de posição segue o padrão **`GALPÃO-SETOR-POSIÇÃO`**, ex.: `G01-A-07` = Galpão 01, Setor A, Posição 07
(numeradas da esquerda para a direita, linha a linha).

### Montando a planta igual ao galpão

No **Mapa**, clique em **Editar planta**: arraste os blocos (setores) para a posição real, adicione etiquetas de texto
("CAIXAS 1 L"), corredores amarelos, áreas marcadas e ícones (caixas, extintor, MAX 3, porta, empilhadeira) e clique
em **Salvar planta**. Medidas em posições: 1 = tamanho de um quadrado da grade.

### Planta padrão (Galpão 01)

Na primeira vez que o backend se conecta a um banco **sem galpões**, ele cria automaticamente o **Galpão 01**
desenhado igual ao quadro da fábrica, **vazio**:

| Bloco | Nome                       | Linhas × colunas |
|-------|----------------------------|------------------|
| A     | Bloco superior             | 3 × 5            |
| B     | Bloco lateral esquerdo     | 6 × 3            |
| C     | Bloco inferior             | 4 × 5            |
| D     | Estoque de matéria-prima   | 3 × 4            |
| E     | Coluna da direita          | 3 × 2            |
| F     | Envase / PCP               | 5 × 7            |

Com etiquetas "CAIXAS 1 L", "CAIXAS 5 L", "ESTOQUE DE MATÉRIA PRIMA", "ENVASE / PCP", corredor amarelo,
faixa amarela na borda direita, extintor e adesivos "MAX 3". O mapa vai sendo ocupado conforme as entradas
são registradas. A definição fica em `backend/app/database/default_plant.py`.

### Zerar o banco

Para apagar tudo e voltar à planta padrão vazia: feche o backend, dê dois cliques em `resetar-banco.bat`
(pede para digitar **APAGAR**) e inicie o backend de novo.

### Consistência garantida pelo backend

- Códigos únicos de galpão, setor, produto e recipiente; nome de produto único (ignora maiúsculas e acentos).
- Uma posição só pode ter um recipiente ativo (índice único no MongoDB).
- Entradas e saídas não ultrapassam a capacidade nem deixam volume negativo (atualização atômica).
- Toda operação gera uma movimentação com responsável e data/hora.
- Produto com histórico é arquivado, não apagado; galpão/setor com recipientes não pode ser excluído.

## Estrutura

```
AmazonAgrosciences/
├── backend/
│   ├── app/
│   │   ├── core/          # configurações (.env), logging, exceções
│   │   ├── database/      # conexão MongoDB e nomes das coleções
│   │   ├── models/        # documentos do banco (próximas etapas)
│   │   ├── schemas/       # validação Pydantic (entrada/saída da API)
│   │   ├── services/      # regras de negócio (próximas etapas)
│   │   ├── routes/        # endpoints REST, agregados em /api/v1
│   │   └── main.py        # criação da aplicação FastAPI
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/    # componentes reutilizáveis
│   │   ├── pages/         # telas
│   │   ├── hooks/         # hooks customizados
│   │   ├── services/      # cliente HTTP e serviços por módulo
│   │   ├── contexts/      # contextos globais (ex.: autenticação)
│   │   ├── types/         # tipos TypeScript
│   │   ├── styles/        # variáveis de design e estilos globais
│   │   └── assets/
│   ├── .env.example
│   └── package.json
├── setup.bat              # instala tudo (Windows)
├── resetar-banco.bat      # apaga todos os dados e volta à planta padrão vazia
├── iniciar-backend.bat
└── iniciar-frontend.bat
```

## Pré-requisitos

- **Python 3.11 ou superior**: marque "Add python.exe to PATH" na instalação
- **Node.js 20.19+ ou 22 LTS** (exigência do Vite 7)
- **MongoDB**: um dos dois:
  - *MongoDB Community Server* instalado localmente (`mongodb://localhost:27017`), ou
  - um cluster gratuito no *MongoDB Atlas*, com a URI colocada em `backend\.env`

Confira no CMD:

```cmd
python --version
node --version
npm --version
```

## Instalação (uma vez só)

Dê dois cliques em `setup.bat`, ou no CMD:

```cmd
cd C:\Users\User\Desktop\AmazonAgrosciences
setup.bat
```

O script cria o ambiente virtual Python, instala as dependências do backend e do frontend e
cria os arquivos `.env` a partir dos `.env.example`.

## Executando pelo CMD do Windows

Use **duas janelas do CMD**, uma para cada parte.

**Janela 1 — Backend**

```cmd
cd C:\Users\User\Desktop\AmazonAgrosciences\backend
.venv\Scripts\activate
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Janela 2 — Frontend**

```cmd
cd C:\Users\User\Desktop\AmazonAgrosciences\frontend
npm run dev
```

Atalho: dois cliques em `iniciar-backend.bat` e `iniciar-frontend.bat`.

## Endereços

| O quê                     | URL                                   |
|---------------------------|---------------------------------------|
| Sistema (frontend)        | http://localhost:5173                 |
| API                       | http://127.0.0.1:8000                 |
| Documentação da API       | http://127.0.0.1:8000/docs            |
| Health check              | http://127.0.0.1:8000/api/v1/health   |

A tela inicial mostra o status do frontend, da API e do MongoDB. Se os três estiverem
"Operacional", a integração está funcionando.

## Variáveis de ambiente

- `backend\.env`: URI do MongoDB, nome do banco, origens CORS. **Nunca versione este arquivo.**
- `frontend\.env`: apenas a URL da API. Tudo que começa com `VITE_` fica visível no navegador.

## Solução de problemas

| Sintoma                                     | Causa provável / solução                                              |
|---------------------------------------------|-----------------------------------------------------------------------|
| `'python' não é reconhecido`                | Reinstale o Python marcando "Add to PATH", ou use `py` no lugar.      |
| API "Indisponível" na tela                  | O backend não está rodando na janela 1.                               |
| MongoDB "Indisponível"                      | Serviço MongoDB parado ou URI errada em `backend\.env`.               |
| `npm` bloqueado no PowerShell               | Use o CMD, não o PowerShell, ou rode `npm.cmd`.                       |
