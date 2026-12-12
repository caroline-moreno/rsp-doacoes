require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../src/db');

(async () => {
  const usuarios = [
    ['Administrador RSP', 'admin@rsp.org.br', 'Administrador'],
    ['Voluntário Demonstração', 'voluntario@exemplo.com', 'Voluntario'],
  ];
  const hash = await bcrypt.hash('rsp12345', 10);
  for (const [nome, email, perfil] of usuarios) {
    await db.query(
      'INSERT INTO usuarios (nome,email,senha_hash,tipo_perfil) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE senha_hash=VALUES(senha_hash)',
      [nome, email, hash, perfil]);
  }
  const [[u]] = await db.query('SELECT id FROM usuarios WHERE email=?', ['admin@rsp.org.br']);
  const [[{ n }]] = await db.query('SELECT COUNT(*) n FROM lotes_estoque');
  if (!n) {
    await db.query(
      `INSERT INTO lotes_estoque (tipo_insumo,descricao_item,quantidade_inicial,quantidade_atual,data_entrada,data_validade,id_usuario_entrada) VALUES
      ('Alimento Perecível','Leite UHT 1L',40,40,CURDATE(),DATE_ADD(CURDATE(),INTERVAL 10 DAY),?),
      ('Alimento Perecível','Leite UHT 1L',60,60,CURDATE(),DATE_ADD(CURDATE(),INTERVAL 45 DAY),?),
      ('Alimento Não Perecível','Arroz 5kg',80,80,CURDATE(),DATE_ADD(CURDATE(),INTERVAL 300 DAY),?),
      ('Higiene','Sabonete 90g',120,120,CURDATE(),NULL,?)`, [u.id, u.id, u.id, u.id]);
  }
  console.log('Seed concluído. Login: voluntario@exemplo.com / rsp12345');
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
