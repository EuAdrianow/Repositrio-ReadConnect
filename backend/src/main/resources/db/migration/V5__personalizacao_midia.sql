ALTER TABLE usuarios ADD COLUMN banner_url VARCHAR(2048) NOT NULL DEFAULT '';
CREATE TABLE obras_favoritas (
    usuario_id BIGINT NOT NULL,
    obra_id BIGINT NOT NULL,
    data_adicao DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (usuario_id, obra_id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (obra_id) REFERENCES obras(id) ON DELETE CASCADE
);
CREATE TABLE uploads_midia (
    id CHAR(36) PRIMARY KEY,
    usuario_id BIGINT NOT NULL,
    tipo VARCHAR(12) NOT NULL,
    alvo_id BIGINT NOT NULL,
    content_type VARCHAR(30) NOT NULL,
    bytes BIGINT NOT NULL,
    expira_em DATETIME(6) NOT NULL,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    INDEX idx_upload_expira (expira_em)
);
