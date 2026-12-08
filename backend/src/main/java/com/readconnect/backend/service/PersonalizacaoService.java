package com.readconnect.backend.service;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PersonalizacaoService {
    private final JdbcTemplate db;
    private final UsuarioService usuarios;
    private final ModeracaoService moderacao;

    public record Favorita(Long id, String titulo, String autor, String capaUrl) {}
    public record Personalizacao(String bannerUrl, List<Favorita> favoritas) {}

    public PersonalizacaoService(JdbcTemplate db, UsuarioService usuarios, ModeracaoService moderacao) {
        this.db = db;
        this.usuarios = usuarios;
        this.moderacao = moderacao;
    }

    @Transactional(readOnly = true)
    public Personalizacao consultar(Long ator, Long id) {
        usuarios.perfil(ator, id);
        String banner = db.queryForObject("SELECT banner_url FROM usuarios WHERE id = ?", String.class, id);
        List<Favorita> favoritas = db.query("""
            SELECT o.id, o.titulo, o.autor, o.capa_url
            FROM obras_favoritas f JOIN obras o ON o.id = f.obra_id
            WHERE f.usuario_id = ? ORDER BY f.data_adicao DESC, o.id DESC
            """, (rs, n) -> new Favorita(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4)), id);
        return new Personalizacao(banner, favoritas);
    }

    @Transactional
    public void favorita(Long ator, Long obra, boolean adicionar) {
        String tipo = db.queryForList("SELECT tipo FROM usuarios WHERE id = ? FOR UPDATE", String.class, ator)
            .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if ("DEMO".equals(tipo)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        moderacao.verificarAcesso(ator);
        if (!adicionar) {
            db.update("DELETE FROM obras_favoritas WHERE usuario_id = ? AND obra_id = ?", ator, obra);
            return;
        }
        if (db.queryForObject("SELECT COUNT(*) FROM obras_favoritas WHERE usuario_id = ? AND obra_id = ?", Long.class, ator, obra) > 0) return;
        if (db.queryForObject("SELECT COUNT(*) FROM obras_favoritas WHERE usuario_id = ?", Long.class, ator) >= 12) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sua coleção comporta até 12 obras.");
        }
        if (db.queryForObject("SELECT COUNT(*) FROM obras WHERE id = ?", Long.class, obra) == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Obra inexistente.");
        }
        db.update("INSERT INTO obras_favoritas (usuario_id, obra_id) VALUES (?, ?)", ator, obra);
    }
}
