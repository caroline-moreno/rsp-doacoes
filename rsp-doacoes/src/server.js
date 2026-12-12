require('dotenv').config();
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');

const SECRET = process.env.JWT_SECRET;
if (!SECRET) { console.error('Defina JWT_SECRET no arquivo .env'); process.exit(1); }

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// ---------- utilitários ----------
const h = fn => (req, res) => fn(req, res).catch(e => { console.error(e); res.status(500).json({ erro: 'Erro interno do servidor' }); });
const limpa = v => String(v || '').replace(/\D/g, '');
const hashCpf = c => crypto.createHmac('sha256', SECRET).update(c).digest('hex');
const mascara = c => `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**`;
const log = (c, user, acao, entidade, id) =>
  c.query('INSERT INTO logs_auditoria (id_usuario,acao,entidade,id_registro) VALUES (?,?,?,?)', [user, acao, entidade, id]);

function cpfValido(c) {
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += c[i] * (t + 1 - i);
    if (((s * 10) % 11) % 10 != c[t]) return false;
  }
  return true;
}

function dadosFamilia(b) {
  const nome = (b.nome_responsavel || '').trim();
  const endereco = (b.endereco || '').trim();
  const membros = parseInt(b.quantidade_membros) || 1;
  if (!nome || !endereco || membros < 1) return null;
  return { nome, endereco, membros, telefone: (b.telefone || '').trim() || null };
}

// ---------- autenticação ----------
function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  try { req.user = jwt.verify(token, SECRET); next(); }
  catch { res.status(401).json({ erro: 'Não autenticado' }); }
}
app.use('/api', (req, res, next) => (req.path === '/login' ? next() : auth(req, res, next)));

app.post('/api/login', h(async (req, res) => {
  const { email, senha } = req.body;
  const [[u]] = await db.query('SELECT * FROM usuarios WHERE email=?', [email]);
  if (!u || !(await bcrypt.compare(senha || '', u.senha_hash)))
    return res.status(401).json({ erro: 'E-mail ou senha incorretos' });
  const token = jwt.sign({ id: u.id, nome: u.nome, perfil: u.tipo_perfil }, SECRET, { expiresIn: '8h' });
  res.json({ token, nome: u.nome, perfil: u.tipo_perfil });
}));

// ---------- famílias beneficiárias (RF1) ----------
app.get('/api/beneficiarios', h(async (req, res) => {
  const [rows] = await db.query(
    'SELECT id,nome_responsavel,cpf_mascarado,quantidade_membros,endereco,telefone FROM beneficiarios ORDER BY nome_responsavel');
  res.json(rows);
}));

app.post('/api/beneficiarios', h(async (req, res) => {
  const d = dadosFamilia(req.body);
  const cpf = limpa(req.body.cpf);
  if (!d) return res.status(400).json({ erro: 'Preencha nome e endereço' });
  if (!cpfValido(cpf)) return res.status(400).json({ erro: 'CPF inválido' });
  try {
    const [r] = await db.query(
      'INSERT INTO beneficiarios (nome_responsavel,cpf_hash,cpf_mascarado,quantidade_membros,endereco,telefone) VALUES (?,?,?,?,?,?)',
      [d.nome, hashCpf(cpf), mascara(cpf), d.membros, d.endereco, d.telefone]);
    await log(db, req.user.id, 'INSERT', 'beneficiarios', r.insertId);
    res.status(201).json({ id: r.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Já existe uma família com este CPF' });
    throw e;
  }
}));

app.put('/api/beneficiarios/:id', h(async (req, res) => {
  const d = dadosFamilia(req.body);
  if (!d) return res.status(400).json({ erro: 'Preencha nome e endereço' });
  const [r] = await db.query(
    'UPDATE beneficiarios SET nome_responsavel=?,quantidade_membros=?,endereco=?,telefone=? WHERE id=?',
    [d.nome, d.membros, d.endereco, d.telefone, req.params.id]);
  if (!r.affectedRows) return res.status(404).json({ erro: 'Família não encontrada' });
  await log(db, req.user.id, 'UPDATE', 'beneficiarios', req.params.id);
  res.json({ ok: true });
}));

app.delete('/api/beneficiarios/:id', h(async (req, res) => {
  if (req.user.perfil !== 'Administrador')
    return res.status(403).json({ erro: 'Somente administradores podem excluir famílias' });
  try {
    const [r] = await db.query('DELETE FROM beneficiarios WHERE id=?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ erro: 'Família não encontrada' });
    await log(db, req.user.id, 'DELETE', 'beneficiarios', req.params.id);
    res.json({ ok: true });
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2')
      return res.status(409).json({ erro: 'Esta família já recebeu itens e não pode ser excluída' });
    throw e;
  }
}));

// ---------- estoque (RF2, RF8) ----------
app.get('/api/estoque', h(async (req, res) => {
  const [rows] = await db.query(
    `SELECT id,tipo_insumo,descricao_item,quantidade_atual,data_entrada,data_validade,
            (data_validade IS NOT NULL AND data_validade < CURDATE()) AS vencido,
            DATEDIFF(data_validade, CURDATE()) AS dias_para_vencer
     FROM lotes_estoque WHERE quantidade_atual > 0
     ORDER BY data_validade IS NULL, data_validade, data_entrada`);
  res.json(rows);
}));

app.post('/api/estoque', h(async (req, res) => {
  const { tipo_insumo, descricao_item, data_validade } = req.body;
  const qtd = parseInt(req.body.quantidade);
  if (!tipo_insumo || !(descricao_item || '').trim() || !(qtd > 0))
    return res.status(400).json({ erro: 'Informe categoria, descrição e quantidade maior que zero' });
  if (data_validade && data_validade < new Date().toISOString().slice(0, 10))
    return res.status(422).json({ erro: 'Item vencido não pode entrar no estoque' });
  const [r] = await db.query(
    `INSERT INTO lotes_estoque (tipo_insumo,descricao_item,quantidade_inicial,quantidade_atual,data_entrada,data_validade,id_usuario_entrada)
     VALUES (?,?,?,?,CURDATE(),?,?)`,
    [tipo_insumo, descricao_item.trim(), qtd, qtd, data_validade || null, req.user.id]);
  await log(db, req.user.id, 'INSERT', 'lotes_estoque', r.insertId);
  res.status(201).json({ id: r.insertId });
}));

// ---------- saída com PEPS e CPF (RF5) ----------
app.post('/api/saidas', h(async (req, res) => {
  const cpf = limpa(req.body.cpf);
  const item = req.body.descricao_item;
  const qtd = parseInt(req.body.quantidade);
  if (!cpfValido(cpf) || !item || !(qtd > 0))
    return res.status(400).json({ erro: 'Informe CPF válido, item e quantidade maior que zero' });

  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    const [[fam]] = await c.query('SELECT id FROM beneficiarios WHERE cpf_hash=?', [hashCpf(cpf)]);
    if (!fam) { await c.rollback(); return res.status(404).json({ erro: 'CPF não cadastrado entre as famílias' }); }

    // PEPS: consome primeiro os lotes que vencem antes; lotes vencidos nunca saem
    const [lotes] = await c.query(
      `SELECT id,quantidade_atual FROM lotes_estoque
       WHERE descricao_item=? AND quantidade_atual>0 AND (data_validade IS NULL OR data_validade>=CURDATE())
       ORDER BY data_validade IS NULL, data_validade, data_entrada FOR UPDATE`, [item]);

    let falta = qtd;
    for (const l of lotes) {
      if (!falta) break;
      const t = Math.min(falta, l.quantidade_atual);
      await c.query('INSERT INTO movimentacoes_saida (id_lote,id_beneficiario,id_usuario_saida,quantidade_retirada) VALUES (?,?,?,?)',
        [l.id, fam.id, req.user.id, t]);
      await c.query('UPDATE lotes_estoque SET quantidade_atual=quantidade_atual-? WHERE id=?', [t, l.id]);
      falta -= t;
    }
    if (falta > 0) { await c.rollback(); return res.status(422).json({ erro: `Estoque insuficiente: faltam ${falta} unidade(s)` }); }

    await log(c, req.user.id, 'INSERT', 'movimentacoes_saida', fam.id);
    await c.commit();
    res.status(201).json({ ok: true });
  } catch (e) { await c.rollback(); throw e; }
  finally { c.release(); }
}));

app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));

const porta = process.env.PORT || 3000;
app.listen(porta, () => console.log(`Servidor em http://localhost:${porta}`));
