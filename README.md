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
| **Usuários**      | (Administradores) Cria acessos, define o perfil e desativa quem saiu da empresa |
| **Relatórios**    | Botão **Exportar Excel** no Dashboard, em Produtos (estoque) e em Movimentações (por período) |

### Login e perfis

Todas as telas e a API exigem login. Na primeira vez que o backend sobe com o banco vazio, ele cria o
administrador definido em `backend\.env`:

| Variável         | Padrão                 |
|------------------|------------------------|
| `ADMIN_EMAIL`    | `admin@amazonagro.com` |
| `ADMIN_PASSWORD` | `admin123`             |

**Troque essa senha** em **Usuários** assim que entrar. Perfis:

- **Funcionário**: consulta tudo, cadastra e edita produtos, registra entradas, saídas e transferências.
- **Administrador**: além disso, desenha as plantas, cria/exclui galpões e setores, exclui produtos e gerencia usuários.

O responsável de cada movimentação é gravado automaticamente com o nome de quem está logado
(não é mais digitado), então o histórico não pode ser forjado.

### Relatórios em Excel

- **Estoque** (`/api/v1/reports/estoque.xlsx`): aba *Resumo por produto* (litros, recipientes, situação) e
  aba *Recipientes* (onde está cada IBC/barril, lote, validade, nível).
- **Movimentações** (`/api/v1/reports/movimentacoes.xlsx`): filtra por período e tipo.

As planilhas abrem no Excel com cabeçalho fixo, filtros e horários de Brasília.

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

### Cadastrar o mapa de outro galpão

No **Mapa**, clique em **+ Novo galpão** (ao lado dos botões G01, G02...). Informe código e nome e escolha como começar:

- **Quadro em branco**: abre direto o editor para desenhar. Use **+ Bloco** para criar cada bloco de posições
  (linhas × colunas), arraste para o lugar certo e adicione textos, corredores e ícones.
- **Copiar de outro galpão**: mesmos blocos e desenho de um galpão existente, vazio (recipientes não são copiados).
- **Modelo do quadro da fábrica**: a planta do quadro real, vazia.

No **Editar planta**, toque num bloco para mudar nome, linhas e colunas (**Aplicar**) ou **Excluir bloco**
(só é possível se não houver recipientes nele). Ao terminar, clique em **Salvar planta**.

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

## Jeito mais fácil: VS Code

1. No VS Code, abra a pasta **AmazonAgrosciences inteira** (Arquivo → Abrir pasta). Não abra só a pasta `backend`.
2. Instale as extensões sugeridas (Python e Python Debugger), se o VS Code pedir.
3. Primeira vez: **Terminal → Executar tarefa → Instalar dependências (primeira vez)**.
4. Para usar o sistema: **Ctrl + Shift + B**. Isso inicia o backend e o frontend, cada um num terminal.
   - Só o backend: aperte **F5** e escolha **Backend (FastAPI)**.
5. Abra http://localhost:5173.

> Não use o botão ▶ "Run Python File" nos arquivos do backend: ele roda o arquivo isolado e dá
> `No module named 'app'`. Use F5 ou os comandos abaixo.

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

## Publicar na internet (grátis)

Passo a passo completo em **[DEPLOY.md](DEPLOY.md)**: MongoDB Atlas (banco) + Render (servidor), com um
único link para mostrar ao cliente e um botão opcional "Entrar como demonstração".

## Testes do backend

```cmd
cd backend
.venv\Scripts\activate
pip install -r requirements-dev.txt
python -m pytest -q
```

## Variáveis de ambiente

- `backend\.env`: URI do MongoDB, nome do banco, origens CORS, `JWT_SECRET`, administrador inicial e
  acesso de demonstração. **Nunca versione este arquivo.**
- `frontend\.env`: apenas a URL da API. Tudo que começa com `VITE_` fica visível no navegador.

## Solução de problemas

| Sintoma                                     | Causa provável / solução                                              |
|---------------------------------------------|-----------------------------------------------------------------------|
| `'python' não é reconhecido`                | Reinstale o Python marcando "Add to PATH", ou use `py` no lugar.      |
| API "Indisponível" na tela                  | O backend não está rodando na janela 1.                               |
| MongoDB "Indisponível"                      | Serviço MongoDB parado ou URI errada em `backend\.env`.               |
| `npm` bloqueado no PowerShell               | Use o CMD, não o PowerShell, ou rode `npm.cmd`.                       |
| `No module named 'app'`                     | O arquivo foi rodado pelo botão ▶ do VS Code. Use F5 (Backend) ou `python -m ...` dentro de `backend`. |
| Volta para a tela de login sozinho          | A sessão expira em 12 h (`JWT_EXPIRE_HOURS`). Entre de novo.            |
| "E-mail ou senha incorretos" no 1º acesso   | O banco já tinha usuários: o admin padrão só é criado em banco sem usuários. |
| `Activate.ps1 não pode ser carregado`       | No PowerShell rode antes: `Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned`. |
