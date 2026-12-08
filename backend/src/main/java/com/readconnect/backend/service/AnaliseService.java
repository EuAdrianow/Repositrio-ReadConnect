package com.readconnect.backend.service;

import com.readconnect.backend.dto.AnaliseDto.*;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AnaliseService {
    private final JdbcTemplate db;
    private final ModeracaoService moderacao;

    private static final String CONSULTA = """
        SELECT a.*,
            (SELECT COUNT(*) FROM curtidas c WHERE c.analise_id = a.id) AS curtidas,
            (SELECT COUNT(*) FROM comentarios c WHERE c.analise_id = a.id) AS comentarios,
            EXISTS(SELECT 1 FROM curtidas c WHERE c.analise_id = a.id AND c.usuario_id = ?) AS minha,
            (SELECT GROUP_CONCAT(CONCAT('/api/midia/publica/', SUBSTRING_INDEX(x.objeto_s3, '/', -1)) ORDER BY x.ordem SEPARATOR ',')
             FROM anexos x WHERE x.analise_id = a.id AND x.objeto_s3 LIKE 'readconnect/publicados/%') AS imagens
        FROM analises a
        WHERE NOT EXISTS (
            SELECT 1 FROM bloqueios b
            WHERE (b.origem = ? AND b.destino = a.usuario_id)
               OR (b.destino = ? AND b.origem = a.usuario_id)
        )
        """;

    private static final RowMapper<Analise> ANALISE = (rs, n) -> new Analise(
        rs.getLong("id"), rs.getLong("usuario_id"), rs.getLong("obra_id"),
        rs.getString("titulo"), rs.getString("conteudo"), rs.getInt("nota"),
        rs.getLong("curtidas"), rs.getLong("comentarios"),
        rs.getObject("data_publicacao", LocalDateTime.class),
        rs.getObject("data_atualizacao", LocalDateTime.class),
        rs.getBoolean("minha"), rs.getString("imagens") == null ? List.of() : List.of(rs.getString("imagens").split(","))
    );

    private static final RowMapper<Comentario> COMENTARIO = (rs, n) -> new Comentario(
        rs.getLong("id"), rs.getLong("analise_id"), rs.getLong("usuario_id"),
        rs.getString("conteudo"), rs.getObject("data_publicacao", LocalDateTime.class)
    );

    public AnaliseService(JdbcTemplate db, ModeracaoService moderacao) {
        this.db = db;
        this.moderacao = moderacao;
    }

    private ResponseStatusException erro(HttpStatus status, String mensagem) {
        return new ResponseStatusException(status, mensagem);
    }

    private String cargo(Long usuario) {
        return db.queryForList("SELECT tipo FROM usuarios WHERE id = ? FOR UPDATE", String.class, usuario)
            .stream().findFirst().orElseThrow(() -> erro(HttpStatus.UNAUTHORIZED, "Conta inexistente"));
    }

    private String interacao(Long usuario, String funcao) {
        String tipo = cargo(usuario);
        if (!List.of("LEITOR", "ADMIN", "SUPER_ADMIN").contains(tipo)) {
            throw erro(HttpStatus.FORBIDDEN, "Acesso negado");
        }
        moderacao.verificarRestricao(usuario, funcao);
        return tipo;
    }

    private void pagina(int pagina, int tamanho) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw erro(HttpStatus.BAD_REQUEST, "Paginação inválida");
        }
    }

    private long inserir(String sql, Object... valores) {
        var chave = new GeneratedKeyHolder();
        db.update(con -> {
            var ps = con.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            for (int i = 0; i < valores.length; i++) {
                ps.setObject(i + 1, valores[i]);
            }
            return ps;
        }, chave);
        return chave.getKey().longValue();
    }

    private void obra(Long id) {
        if (db.queryForList("SELECT id FROM obras WHERE id = ? FOR UPDATE", Long.class, id).isEmpty()) {
            throw erro(HttpStatus.NOT_FOUND, "Obra inexistente");
        }
    }

    private Long autor(Long usuario, Long id) {
        Long autor = db.queryForList("SELECT usuario_id FROM analises WHERE id = ? FOR UPDATE", Long.class, id)
            .stream().findFirst().orElseThrow(() -> erro(HttpStatus.NOT_FOUND, "Análise inexistente"));
        if (db.queryForObject("""
            SELECT COUNT(*) FROM bloqueios
            WHERE (origem = ? AND destino = ?) OR (origem = ? AND destino = ?)
            """, Long.class, usuario, autor, autor, usuario) > 0) {
            throw erro(HttpStatus.NOT_FOUND, "Análise inexistente");
        }
        return autor;
    }

    private void proprietario(Long usuario, Long autor) {
        if (!usuario.equals(autor)) {
            throw erro(HttpStatus.FORBIDDEN, "Somente o autor pode editar");
        }
    }

    private void podeExcluir(Long usuario, Long autor, String tipo) {
        if (usuario.equals(autor)) {
            return;
        }
        String cargoAutor = db.queryForObject("SELECT tipo FROM usuarios WHERE id = ?", String.class, autor);
        if (!(tipo.equals("SUPER_ADMIN") && List.of("ADMIN", "LEITOR").contains(cargoAutor)
            || tipo.equals("ADMIN") && "LEITOR".equals(cargoAutor))) {
            throw erro(HttpStatus.FORBIDDEN, "Acesso negado");
        }
    }

    private void validar(DadosAnalise dados) {
        if (dados.titulo().trim().length() < 5 || dados.conteudo().trim().length() < 50) {
            throw erro(HttpStatus.BAD_REQUEST, "Título ou conteúdo muito curto");
        }
    }

    @Transactional(readOnly = true)
    public List<Analise> listar(Long usuario, Long obraId, Long usuarioId, int pagina, int tamanho) {
        pagina(pagina, tamanho);
        return db.query(CONSULTA + """
            AND (? IS NULL OR a.obra_id = ?) AND (? IS NULL OR a.usuario_id = ?)
            ORDER BY a.data_publicacao DESC, a.id DESC LIMIT ? OFFSET ?
            """, ANALISE, usuario, usuario, usuario, obraId, obraId, usuarioId, usuarioId,
            tamanho, (long) pagina * tamanho);
    }

    @Transactional(readOnly = true)
    public Analise buscar(Long usuario, Long id) {
        return db.query(CONSULTA + " AND a.id = ?", ANALISE, usuario, usuario, usuario, id)
            .stream().findFirst().orElseThrow(() -> erro(HttpStatus.NOT_FOUND, "Análise inexistente"));
    }

    @Transactional
    public Analise criar(Long usuario, DadosAnalise dados) {
        interacao(usuario, "ANALISES");
        validar(dados);
        obra(dados.obraId());
        long id = inserir("""
            INSERT INTO analises (usuario_id, obra_id, titulo, conteudo, nota, data_publicacao)
            VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(6))
            """, usuario, dados.obraId(), dados.titulo().trim(), dados.conteudo().trim(), dados.nota());
        return buscar(usuario, id);
    }

    @Transactional
    public Analise editar(Long usuario, Long id, DadosAnalise dados) {
        interacao(usuario, "ANALISES");
        validar(dados);
        obra(dados.obraId());
        proprietario(usuario, autor(usuario, id));
        Long obraAtual = db.queryForObject("SELECT obra_id FROM analises WHERE id = ?", Long.class, id);
        if (!dados.obraId().equals(obraAtual)) {
            throw erro(HttpStatus.BAD_REQUEST, "A obra vinculada não pode ser alterada após a publicação");
        }
        db.update("""
            UPDATE analises SET obra_id = ?, titulo = ?, conteudo = ?, nota = ?,
                data_atualizacao = UTC_TIMESTAMP(6) WHERE id = ?
            """, dados.obraId(), dados.titulo().trim(), dados.conteudo().trim(), dados.nota(), id);
        return buscar(usuario, id);
    }

    @Transactional
    public void excluir(Long usuario, Long id) {
        String tipo = interacao(usuario, "ANALISES");
        Long autor = autor(usuario, id);
        podeExcluir(usuario, autor, tipo);
        db.update("""
            INSERT INTO arquivos_pendentes_exclusao (objeto_s3)
            SELECT objeto_s3 FROM anexos WHERE analise_id = ?
            ON DUPLICATE KEY UPDATE objeto_s3 = arquivos_pendentes_exclusao.objeto_s3
            """, id);
        db.update("DELETE FROM analises WHERE id = ?", id);
        if (!usuario.equals(autor)) {
            registrar(usuario, "EXCLUIR_ANALISE", id);
        }
    }

    private void registrar(Long usuario, String acao, Long id) {
        db.update("INSERT INTO logs_administrativos (ator_id, acao, alvo_id) VALUES (?, ?, ?)", usuario, acao, id);
    }

    @Transactional(readOnly = true)
    public List<Comentario> comentarios(Long usuario, Long id, int pagina, int tamanho) {
        pagina(pagina, tamanho);
        buscar(usuario, id);
        return db.query("""
            SELECT c.* FROM comentarios c WHERE c.analise_id = ? AND NOT EXISTS (
                SELECT 1 FROM bloqueios b
                WHERE (b.origem = ? AND b.destino = c.usuario_id)
                   OR (b.destino = ? AND b.origem = c.usuario_id)
            ) ORDER BY c.data_publicacao, c.id LIMIT ? OFFSET ?
            """, COMENTARIO, id, usuario, usuario, tamanho, (long) pagina * tamanho);
    }

    @Transactional
    public Comentario comentar(Long usuario, Long id, DadosComentario dados) {
        interacao(usuario, "COMENTARIOS");
        Long destinatario = autor(usuario, id);
        long comentario = inserir("""
            INSERT INTO comentarios (analise_id, usuario_id, conteudo, data_publicacao)
            VALUES (?, ?, ?, UTC_TIMESTAMP(6))
            """, id, usuario, dados.conteudo().trim());
        NotificacaoEventos.registrar(db, usuario, destinatario, "comentou sua análise.", "/obra", db.queryForObject("SELECT obra_id FROM analises WHERE id = ?", Long.class, id), "bi-chat-dots");
        return db.queryForObject("SELECT * FROM comentarios WHERE id = ?", COMENTARIO, comentario);
    }

    @Transactional
    public void excluirComentario(Long usuario, Long id, Long comentario) {
        String tipo = interacao(usuario, "COMENTARIOS");
        autor(usuario, id);
        Long autor = db.queryForList("SELECT usuario_id FROM comentarios WHERE id = ? AND analise_id = ? FOR UPDATE",
            Long.class, comentario, id).stream().findFirst()
            .orElseThrow(() -> erro(HttpStatus.NOT_FOUND, "Comentário inexistente"));
        podeExcluir(usuario, autor, tipo);
        db.update("DELETE FROM comentarios WHERE id = ?", comentario);
        if (!usuario.equals(autor)) {
            registrar(usuario, "EXCLUIR_COMENTARIO", comentario);
        }
    }

    @Transactional
    public Analise curtir(Long usuario, Long id, boolean curtir) {
        interacao(usuario, "CURTIDAS");
        Long destinatario = autor(usuario, id);
        if (curtir) {
            if (db.queryForObject("SELECT COUNT(*) FROM curtidas WHERE analise_id = ? AND usuario_id = ?", Long.class, id, usuario) == 0) {
                db.update("INSERT INTO curtidas (analise_id, usuario_id, data_curtida) VALUES (?, ?, UTC_TIMESTAMP(6))", id, usuario);
                NotificacaoEventos.registrar(db, usuario, destinatario, "curtiu sua análise.", "/obra", db.queryForObject("SELECT obra_id FROM analises WHERE id = ?", Long.class, id), "bi-heart");
            }
        } else {
            db.update("DELETE FROM curtidas WHERE analise_id = ? AND usuario_id = ?", id, usuario);
        }
        return buscar(usuario, id);
    }
}
