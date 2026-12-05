CREATE TABLE recursos_punicoes (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 punicao_id BIGINT NOT NULL UNIQUE,
 usuario_id BIGINT NOT NULL,
 justificativa VARCHAR(2000) NOT NULL,
 situacao VARCHAR(12) NOT NULL DEFAULT 'PENDENTE',
 data_envio DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 decidido_por BIGINT, resposta VARCHAR(1000), data_decisao DATETIME(6),
 FOREIGN KEY(punicao_id) REFERENCES punicoes_usuarios(id),
 CHECK(situacao IN ('PENDENTE','ACEITO','RECUSADO'))
);
