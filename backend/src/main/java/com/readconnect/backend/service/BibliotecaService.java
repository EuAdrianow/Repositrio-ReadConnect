package com.readconnect.backend.service;

import com.readconnect.backend.dto.BibliotecaDto.*;
import com.readconnect.backend.enums.TipoObra;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.sql.Statement;

@Service
public class BibliotecaService {
    private final JdbcTemplate db;
    private final ModeracaoService moderacao;

    private static final String CONSULTA = """
        SELECT o.*, c.nome AS categoria,
               COALESCE((SELECT AVG(a.nota) FROM analises a WHERE a.obra_id = o.id), 0) AS avaliacao,
               (SELECT COUNT(*) FROM analises a WHERE a.obra_id = o.id) AS quantidade
        FROM obras o JOIN categorias c ON c.id = o.categoria_id
        """;

    private static final RowMapper<Obra> OBRA = (rs, n) -> new Obra(
        rs.getLong("id"), rs.getString("titulo"), rs.getString("autor"),
        TipoObra.valueOf(rs.getString("tipo")), rs.getLong("categoria_id"),
        rs.getString("categoria"), rs.getString("descricao"), rs.getString("capa_url"),
        rs.getDouble("avaliacao"), rs.getLong("quantidade"),
        rs.getTimestamp("data_cadastro").toLocalDateTime()
    );

    public BibliotecaService(JdbcTemplate db, ModeracaoService moderacao) {
        this.db = db;
        this.moderacao = moderacao;
    }

    private void administrador(Long id) {
        var cargos = db.queryForList("SELECT tipo FROM usuarios WHERE id = ? FOR UPDATE", String.class, id);
        if (cargos.isEmpty() || !List.of("ADMIN", "SUPER_ADMIN").contains(cargos.getFirst())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Acesso negado");
        }
        moderacao.verificarAcesso(id);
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

    private void existente(String tabela, Long id) {
        if (db.queryForList("SELECT id FROM " + tabela + " WHERE id = ? FOR UPDATE", Long.class, id).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Registro inexistente");
        }
    }

    @Transactional(readOnly = true)
    public List<Obra> listar(String busca, TipoObra tipo, Long categoriaId, int pagina, int tamanho) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100 || busca.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Filtro inválido");
        }
        String termo = busca.trim();
        String tipoNome = tipo == null ? null : tipo.name();
        return db.query(CONSULTA + """
            WHERE (LOCATE(?, o.titulo) > 0 OR LOCATE(?, o.autor) > 0 OR LOCATE(?, c.nome) > 0)
              AND (? IS NULL OR o.tipo = ?)
              AND (? IS NULL OR o.categoria_id = ?)
            ORDER BY o.titulo, o.id LIMIT ? OFFSET ?
            """, OBRA, termo, termo, termo, tipoNome, tipoNome, categoriaId, categoriaId,
            tamanho, (long) pagina * tamanho);
    }

    @Transactional(readOnly = true)
    public Obra buscar(Long id) {
        return db.query(CONSULTA + " WHERE o.id = ?", OBRA, id).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Obra inexistente"));
    }

    @Transactional
    public Obra criar(Long ator, DadosObra dados) {
        administrador(ator);
        existente("categorias", dados.categoriaId());
        long id = inserir("""
            INSERT INTO obras (titulo, autor, tipo, categoria_id, descricao, data_cadastro)
            VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(6))
            """, dados.titulo().trim(), dados.autor().trim(), dados.tipo().name(),
            dados.categoriaId(), dados.descricao().trim());
        return buscar(id);
    }

    @Transactional
    public Obra editar(Long ator, Long id, DadosObra dados) {
        administrador(ator);
        existente("categorias", dados.categoriaId());
        existente("obras", id);
        db.update("""
            UPDATE obras SET titulo = ?, autor = ?, tipo = ?, categoria_id = ?, descricao = ?
            WHERE id = ?
            """, dados.titulo().trim(), dados.autor().trim(), dados.tipo().name(),
            dados.categoriaId(), dados.descricao().trim(), id);
        return buscar(id);
    }

    @Transactional
    public void excluir(Long ator, Long id) {
        administrador(ator);
        existente("obras", id);
        db.update("""
            INSERT INTO arquivos_pendentes_exclusao (objeto_s3)
            SELECT x.objeto_s3 FROM anexos x JOIN analises a ON a.id = x.analise_id
            WHERE a.obra_id = ?
            ON DUPLICATE KEY UPDATE objeto_s3 = arquivos_pendentes_exclusao.objeto_s3
            """, id);
        MidiaService.enfileirarUrl(db, db.queryForObject("SELECT capa_url FROM obras WHERE id = ?", String.class, id));
        db.update("DELETE FROM obras WHERE id = ?", id);
        db.update("INSERT INTO logs_administrativos (ator_id, acao, alvo_id) VALUES (?, ?, ?)",
            ator, "EXCLUIR_OBRA", id);
    }

    @Transactional(readOnly = true)
    public List<Categoria> categorias() {
        return db.query("SELECT id, nome FROM categorias ORDER BY nome", (rs, n) ->
            new Categoria(rs.getLong("id"), rs.getString("nome")));
    }

    @Transactional
    public Categoria criarCategoria(Long ator, DadosCategoria dados) {
        administrador(ator);
        String nome = dados.nome().trim();
        return new Categoria(inserir("INSERT INTO categorias (nome) VALUES (?)", nome), nome);
    }

    @Transactional
    public Categoria editarCategoria(Long ator, Long id, DadosCategoria dados) {
        administrador(ator);
        existente("categorias", id);
        String nome = dados.nome().trim();
        db.update("UPDATE categorias SET nome = ? WHERE id = ?", nome, id);
        return new Categoria(id, nome);
    }

    @Transactional
    public void excluirCategoria(Long ator, Long id) {
        administrador(ator);
        existente("categorias", id);
        if (db.queryForObject("SELECT COUNT(*) FROM obras WHERE categoria_id = ?", Long.class, id) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Categoria em uso");
        }
        db.update("DELETE FROM categorias WHERE id = ?", id);
    }
}
