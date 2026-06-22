
CREATE TYPE tipo_usuario AS ENUM ('COMUM', 'LOJISTA');


CREATE TABLE usuario (
	id_usuario SERIAL PRIMARY KEY,
	nome_completo VARCHAR(100) NOT NULL,
	cpf VARCHAR(11) UNIQUE NOT NULL,
	email VARCHAR(100) UNIQUE NOT NULL,
	senha VARCHAR(255) NOT NULL,
	tipo tipo_usuario NOT NULL DEFAULT 'COMUM'
);



CREATE TABLE carteira (
	id_carteira SERIAL PRIMARY KEY,
	id_usuario INT NOT NULL UNIQUE,
	saldo DECIMAL(12,2) NOT NULL DEFAULT 0,
	FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
);


CREATE TABLE transferencia (
	id_transferencia SERIAL PRIMARY KEY,
	id_pagador INT NOT NULL,
	id_recebedor INT NOT NULL,
	valor DECIMAL(12,2) NOT NULL,
	data_transferencia TIMESTAMP NOT NULL DEFAULT NOW(),
	FOREIGN KEY (id_pagador) REFERENCES usuario(id_usuario),
	FOREIGN KEY (id_recebedor) REFERENCES usuario(id_usuario)
);


INSERT INTO usuario (nome_completo, cpf, email, senha, tipo) VALUES
('Pedro Silva', '15569948303', 'pedro@email.com', 'pedro.silva123', 'COMUM'),
('Gabriel Souza', '24787654345', 'gabriel@email.com', 'gabriel.souza123', 'COMUM'),
('Loja do Joao', '47799886838', 'loja@email.com', 'loja.joao123', 'LOJISTA');

INSERT INTO carteira (id_usuario, saldo) VALUES
(1, 500.00),
(2, 100.00),
(3, 0.00);
