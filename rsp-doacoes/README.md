# Sistema de Gestão de Doações — Rede Solidária Pompeia

Projeto Integrador Extensionista II (ADS · UNIMAR). Sistema web para controlar famílias beneficiárias e o estoque de doações da RSP, com saída pelo método PEPS.

**Stack:** Node.js + Express · MySQL · JWT · HTML/CSS/JavaScript puro.

## Como rodar

Pré-requisitos: Node.js 18+ e MySQL 8.

```bash
git clone https://github.com/caroline-moreno/rsp-doacoes.git && cd rsp-doacoes
npm install
```

No MySQL: `SOURCE database/schema.sql;`

```bash
cp .env.example .env      # preencha DB_PASSWORD e JWT_SECRET
npm run seed              # cria usuários de demonstração e alguns lotes
npm start
```

Abra http://localhost:3000

Usuário de demonstração: `voluntario@exemplo.com` / `rsp12345`
(administrador, que pode excluir famílias: `admin@rsp.org.br` / `rsp12345`)

## O que o sistema faz
- Login com JWT; todas as rotas `/api` (exceto `/api/login`) respondem 401 sem token.
- Cadastro, edição e exclusão de famílias. O CPF é validado e guardado só como hash (HMAC) + versão mascarada.
- Entrada de lotes com categoria, quantidade e validade.
- Saída vinculada ao CPF da família: o sistema consome automaticamente o lote que vence primeiro (PEPS), nunca retira item vencido e faz tudo em transação.
- Registro de auditoria (quem fez o quê) na tabela `logs_auditoria`.

## Estrutura
```
database/  schema.sql, seed.js
src/       server.js (rotas e regras), db.js
public/    index.html, app.js, style.css
```
