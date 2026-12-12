CREATE DATABASE IF NOT EXISTS rsp_doacoes CHARACTER SET utf8mb4;
USE rsp_doacoes;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  tipo_perfil ENUM('Administrador','Coordenador','Voluntario') NOT NULL DEFAULT 'Voluntario',
  data_cadastro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- CPF nunca é guardado em texto: hash (busca) + versão mascarada (exibição). LGPD.
CREATE TABLE IF NOT EXISTS beneficiarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome_responsavel VARCHAR(100) NOT NULL,
  cpf_hash CHAR(64) NOT NULL UNIQUE,
  cpf_mascarado VARCHAR(14) NOT NULL,
  quantidade_membros INT NOT NULL DEFAULT 1,
  endereco VARCHAR(255) NOT NULL,
  telefone VARCHAR(20) NULL,
  data_cadastro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS lotes_estoque (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tipo_insumo VARCHAR(50) NOT NULL,
  descricao_item VARCHAR(100) NOT NULL,
  quantidade_inicial INT NOT NULL,
  quantidade_atual INT NOT NULL DEFAULT 0,
  data_entrada DATE NOT NULL,
  data_validade DATE NULL,
  id_usuario_entrada INT NOT NULL,
  FOREIGN KEY (id_usuario_entrada) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS movimentacoes_saida (
  id INT AUTO_INCREMENT PRIMARY KEY,
  id_lote INT NOT NULL,
  id_beneficiario INT NOT NULL,
  id_usuario_saida INT NOT NULL,
  quantidade_retirada INT NOT NULL,
  data_saida TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_lote) REFERENCES lotes_estoque(id),
  FOREIGN KEY (id_beneficiario) REFERENCES beneficiarios(id),
  FOREIGN KEY (id_usuario_saida) REFERENCES usuarios(id)
);

CREATE TABLE IF NOT EXISTS logs_auditoria (
  id INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario INT NOT NULL,
  acao VARCHAR(20) NOT NULL,
  entidade VARCHAR(30) NOT NULL,
  id_registro INT NULL,
  data_hora TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_usuario) REFERENCES usuarios(id)
);
