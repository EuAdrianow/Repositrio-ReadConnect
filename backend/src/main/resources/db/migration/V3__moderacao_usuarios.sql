CREATE TABLE punicoes_usuarios (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 usuario_id BIGINT NOT NULL, administrador_id BIGINT NOT NULL,
 tipo VARCHAR(20) NOT NULL, motivo VARCHAR(1000) NOT NULL,
 data_inicio DATETIME(6) NOT NULL, data_termino DATETIME(6),
 funcionalidades_bloqueadas VARCHAR(200) NOT NULL DEFAULT '',
 data_revogacao DATETIME(6), revogado_por BIGINT, motivo_revogacao VARCHAR(1000),
 INDEX idx_punicao_usuario(usuario_id,data_revogacao,data_termino),
 CHECK(tipo IN ('ADVERTENCIA','RESTRICAO','SUSPENSAO','BANIMENTO'))
);
CREATE TABLE identificadores_bloqueados (
 punicao_id BIGINT NOT NULL, tipo VARCHAR(10) NOT NULL,
 valor VARCHAR(254) COLLATE utf8mb4_0900_as_ci NOT NULL,
 PRIMARY KEY(punicao_id,tipo,valor), INDEX idx_identificador(tipo,valor),
 FOREIGN KEY(punicao_id) REFERENCES punicoes_usuarios(id)
);
