package com.readconnect.backend.service;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;

final class NotificacaoEventos {
    private NotificacaoEventos() {
    }

    static void registrar(JdbcTemplate db, Long origem, Long destino, String evento, String rota, Long parametro, String icone) {
        if (origem.equals(destino)) {
            return;
        }
        String nickname = db.queryForObject("SELECT nickname FROM usuarios WHERE id = ?", String.class, origem);
        String texto = "@" + nickname + " " + evento;
        String id = UUID.randomUUID().toString();
        if (parametro == null) {
            db.update("INSERT INTO notificacoes (id, usuario_id, texto, rota, icone) VALUES (?, ?, ?, JSON_ARRAY(?), ?)",
                id, destino, texto, rota, icone);
        } else {
            db.update("INSERT INTO notificacoes (id, usuario_id, texto, rota, icone) VALUES (?, ?, ?, JSON_ARRAY(?, ?), ?)",
                id, destino, texto, rota, parametro, icone);
        }
    }
}
