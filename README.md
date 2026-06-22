Para rodar o projeto localmente:

1.Instale as dependencias
npm install


2.Crie o banco e rode o script `init.sql`

3.tenha um arquivo .env na raiz do projeto para conexao com o banco de dados
.env exemplo:
DB_USER=postgres
DB_HOST=localhost
DB_NAME=bankingapp
DB_PASSWORD=admin
DB_PORT=5432


4.Suba a API em modo desenvolvimento
npm run dev



Endpoints da API

Usuário

POST /usuario

Cadastra um novo usuário do tipo comum ou lojista.

Exemplo de requisição:

{
  "nomeCompleto": "Maria Oliveira",
  "cpf": "12345678900",
  "email": "maria@email.com",
  "senha": "minhasenha123",
  "tipo": "COMUM"
}

Observações:

O campo tipo é opcional.
Valor padrão: "COMUM".
Valores aceitos: "COMUM" ou "LOJISTA".

Possíveis respostas:

200 OK — Usuário cadastrado com sucesso.
400 Bad Request — Dados inválidos.
409 Conflict — CPF ou e-mail já cadastrados.
GET /usuario

Retorna a lista de usuários cadastrados.

Observação: o campo senha não é retornado na resposta.

Carteira
GET /carteira/:idUsuario

Consulta o saldo atual da carteira de um usuário.

Parâmetros de rota:

idUsuario: identificador do usuário.
POST /carteira/:idUsuario/deposito

Realiza um depósito na carteira do usuário.

Exemplo de requisição:

{
  "valor": 200
}
Transferência (Fluxo Principal do Desafio)
POST /transferencia

Realiza uma transferência de saldo entre dois usuários.

Exemplo de requisição:

{
  "idPagador": 1,
  "idRecebedor": 2,
  "valor": 150.50
}

Possíveis respostas:

200 OK — Transferência realizada com sucesso.
400 Bad Request — Dados inválidos ou regra de negócio violada.
404 Not Found — Usuário não encontrado.
500 Internal Server Error — Erro interno ou falha em serviços externos.
