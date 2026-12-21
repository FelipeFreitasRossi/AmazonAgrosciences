# Publicar de graça para mostrar ao cliente

O sistema vira **um único endereço** (ex.: `https://amazon-agrosciences-estoque.onrender.com`):
o mesmo servidor entrega as telas e a API. São três contas gratuitas, nenhuma pede cartão:

| Serviço        | Para quê                          | Plano gratuito                                            |
|----------------|-----------------------------------|-----------------------------------------------------------|
| GitHub         | Guardar o código                  | Repositório privado grátis                                |
| MongoDB Atlas  | Banco de dados na nuvem           | Cluster **M0**: 512 MB (sobra para milhares de recipientes) |
| Render         | Rodar o sistema                   | Web Service **Free**                                      |

> **Atenção ao plano grátis do Render:** depois de 15 minutos sem acesso o servidor "dorme".
> O próximo acesso demora cerca de **1 minuto** para acordar; a tela de login avisa
> "O servidor está acordando". **Abra o link 2 minutos antes de mostrar ao cliente.**

---

## 1. Banco de dados: MongoDB Atlas

1. Crie a conta em <https://www.mongodb.com/cloud/atlas/register>.
2. **Create a deployment** → escolha **M0 (Free)** → provedor AWS, região **São Paulo (sa-east-1)** → *Create*.
3. Na janela **Connect**, crie o usuário do banco:
   - Username: `amazonagro`
   - Password: clique em *Autogenerate* e **copie a senha** (use só letras e números).
4. Menu lateral **Network Access** → *Add IP Address* → **Allow access from anywhere** (`0.0.0.0/0`) → *Confirm*.
   O Render gratuito não tem IP fixo; a proteção fica por conta do usuário e da senha.
5. **Database** → *Connect* → *Drivers* → copie a *connection string*. Ela fica assim:

   ```
   mongodb+srv://amazonagro:<db_password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0
   ```

   Troque `<db_password>` pela senha do passo 3. **Guarde essa linha**: é o `MONGODB_URI`.

## 2. Código: GitHub

1. Crie a conta em <https://github.com> e um repositório **privado** chamado `amazon-agrosciences`.
2. No CMD, dentro de `C:\Users\User\Desktop\AmazonAgrosciences`:

   ```bat
   git init
   git add .
   git commit -m "Amazon Agrosciences 1.0"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/amazon-agrosciences.git
   git push -u origin main
   ```

   O `.gitignore` já impede que `backend\.env`, `.venv` e `node_modules` subam.
   Confira no site do GitHub que **não existe** nenhum arquivo `.env` no repositório.

## 3. Servidor: Render

1. Crie a conta em <https://render.com> entrando com o GitHub.
2. **New +** → **Blueprint** → escolha o repositório `amazon-agrosciences`.
   O Render lê o arquivo `render.yaml` e já sabe tudo: Docker, plano Free e teste de saúde.
3. Ele pede os valores secretos:

   | Variável              | O que colocar                                                         |
   |-----------------------|-----------------------------------------------------------------------|
   | `MONGODB_URI`         | A linha do passo 1.5                                                  |
   | `ADMIN_EMAIL`         | Seu e-mail de administrador (ex.: `admin@amazonagro.com`)             |
   | `ADMIN_PASSWORD`      | Uma senha forte só sua                                                |
   | `DEMO_LOGIN_EMAIL`    | Opcional. Ex.: `demo@amazonagro.com`                                  |
   | `DEMO_LOGIN_PASSWORD` | Opcional. Ex.: `demo2026`                                             |

   O `JWT_SECRET` (assinatura das sessões) é gerado sozinho pelo Render. Se você criou o serviço
   sem o Blueprint, gere um no CMD com `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
   `JWT_EXPIRE_HOURS` é opcional: quantas horas o login vale (padrão 12).
4. **Apply**. O primeiro build leva de 5 a 10 minutos. Quando aparecer **Live**, abra o link do serviço.

### Acesso de demonstração

Com `DEMO_LOGIN_EMAIL` e `DEMO_LOGIN_PASSWORD` preenchidos, a tela de login mostra o botão
**"Entrar como demonstração"**: o cliente entra com um clique, sem você passar senha.
O usuário de demonstração é **administrador** (vê e testa tudo, inclusive editar a planta),
mas **não consegue criar nem alterar usuários**: o seu acesso fica protegido mesmo com o link público.
Para tirar o botão, apague as duas variáveis em *Environment* e o Render reinicia sozinho.

## 4. Depois de publicar

- Entre com o `ADMIN_EMAIL`/`ADMIN_PASSWORD` e cadastre os funcionários em **Usuários**.
- Para atualizar o sistema: faça as alterações, depois `git add .`, `git commit -m "..."` e `git push`.
  O Render publica a nova versão sozinho em alguns minutos.
- O administrador inicial só é criado quando o banco **não tem nenhum usuário**. Trocar
  `ADMIN_PASSWORD` depois não muda a senha: troque pela tela **Usuários**.

## Problemas comuns

| Sintoma                                   | Solução                                                                  |
|-------------------------------------------|--------------------------------------------------------------------------|
| Login mostra "Não foi possível conectar ao banco de dados" | `MONGODB_URI` errada (ficou `<db_password>`?) ou o Atlas sem `0.0.0.0/0` em *Network Access*. Corrija em *Environment*. |
| Login mostra "O banco recusou o acesso"   | Usuário ou senha do banco errados dentro da `MONGODB_URI`.               |
| Deploy falha no "Build"                   | Abra *Logs* no Render e me mande o final da mensagem de erro.            |
| "E-mail ou senha incorretos" no 1º acesso | O banco já tinha usuários. Use os dados do primeiro admin criado.         |
| Login demora quase 1 minuto               | Servidor gratuito acordando. Normal no plano Free.                       |
| `bad auth : authentication failed` no log | Senha do usuário do banco errada na `MONGODB_URI`.                       |
| Todo mundo deslogado depois de um deploy  | `JWT_SECRET` não foi definido (o sistema gera um temporário). Crie a variável com um valor fixo. |
