# PIE II · Relatório Final

## 1. Identificação

| Campo | |
|---|---|
| Nome completo | Caroline Moreno Alves Bettini |
| ONG/Empresa | Rede Solidária Pompeia (RSP) |
| Link do repositório | https://github.com/caroline-moreno/rsp-doacoes |

## 2. Como rodar o projeto

```
git clone https://github.com/caroline-moreno/rsp-doacoes.git && cd rsp-doacoes
npm install
No MySQL: SOURCE database/schema.sql;
Copiar .env.example para .env e preencher DB_PASSWORD e JWT_SECRET
npm run seed
npm start
Abrir http://localhost:3000
```

Usuário de demonstração: E-mail `voluntario@exemplo.com` · Senha `rsp12345`

## 3. O que funciona e o que ficou pendente

| Funciona | Pendente |
|---|---|
| Login com JWT e botão Sair | Relatório gráfico mensal (RF6) |
| Cadastro, edição e exclusão de famílias, CPF só como hash e máscara | Portal do doador e agendamento (RF3, RF4) |
| Registro de entrada de lotes com validade | Notificações de agradecimento (RF7) |
| Saída vinculada ao CPF, com PEPS automático | Logs de auditoria criptografados (hoje são registrados, sem criptografia) |
| Rotas da API protegidas (401 sem token) | Editar um lote já registrado |
| Alerta visual de itens perto de vencer | Testes automatizados |
