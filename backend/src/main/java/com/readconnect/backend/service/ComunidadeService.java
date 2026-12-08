package com.readconnect.backend.service;

import com.readconnect.backend.dto.ComunidadeDto.Leitor;
import com.readconnect.backend.dto.ComunidadeDto.PermissaoMensagens;
import com.readconnect.backend.dto.ComunidadeDto.Privacidade;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ComunidadeService {
    private static final String PERFIL = """
        SELECT u.id, u.nome, u.nickname, u.foto_url, u.biografia, u.data_cadastro, u.tipo,
            (SELECT COUNT(*) FROM seguidores s WHERE s.destino = u.id) AS seguidores,
            (SELECT COUNT(*) FROM seguidores s WHERE s.origem = u.id) AS seguindo,
            EXISTS(SELECT 1 FROM seguidores s WHERE s.origem = ? AND s.destino = u.id) AS segue,
            EXISTS(SELECT 1 FROM seguidores s WHERE s.destino = ? AND s.origem = u.id) AS seguido_por
        FROM usuarios u
        WHERE u.tipo <> 'DEMO'
        """;
    private static final String VISIVEL = """
        AND NOT EXISTS (SELECT 1 FROM bloqueios b
            WHERE (b.origem = ? AND b.destino = u.id)
               OR (b.destino = ? AND b.origem = u.id))
        """;
    private final JdbcTemplate db;
    private final ModeracaoService moderacao;

    public ComunidadeService(JdbcTemplate db, ModeracaoService moderacao) {
        this.db = db;
        this.moderacao = moderacao;
    }

    private List<Leitor> consultar(String sql, Object... parametros) {
        return db.query(sql, (rs, n) -> new Leitor(
            rs.getLong("id"), rs.getString("nome"), rs.getString("nickname"),
            rs.getString("foto_url"), rs.getString("biografia"),
            rs.getObject("data_cadastro", LocalDateTime.class), rs.getString("tipo"),
            rs.getLong("seguidores"), rs.getLong("seguindo"),
            rs.getBoolean("segue"), rs.getBoolean("seguido_por")
        ), parametros);
    }

    private long contar(String sql, Object... parametros) {
        return db.queryForObject(sql, Long.class, parametros);
    }

    private ResponseStatusException erro(HttpStatus status, String mensagem) {
        return new ResponseStatusException(status, mensagem);
    }

    private void validarPagina(int pagina, int tamanho) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw erro(HttpStatus.BAD_REQUEST, "Paginacao invalida");
        }
    }

    public List<Leitor> listar(Long ator, String busca, int pagina, int tamanho) {
        validarPagina(pagina, tamanho);
        String termo = busca == null ? "" : busca.strip();
        if (termo.length() > 100) {
            throw erro(HttpStatus.BAD_REQUEST, "Busca muito longa");
        }
        return consultar(PERFIL + VISIVEL + """
            AND u.id <> ? AND (LOCATE(?, u.nome) > 0 OR LOCATE(?, u.nickname) > 0 OR ? = '')
            ORDER BY u.nickname, u.id LIMIT ? OFFSET ?
            """, ator, ator, ator, ator, ator, termo, termo, termo, tamanho, (long) pagina * tamanho);
    }

    public Leitor perfil(Long ator, Long alvo) {
        return consultar(PERFIL + VISIVEL + " AND u.id = ?", ator, ator, ator, ator, alvo)
            .stream().findFirst().orElseThrow(() -> erro(HttpStatus.NOT_FOUND, "Perfil indisponivel"));
    }

    public List<Leitor> vinculos(Long ator, Long alvo, boolean seguidores, int pagina, int tamanho) {
        validarPagina(pagina, tamanho);
        perfil(ator, alvo);
        String filtro = seguidores
            ? " AND EXISTS (SELECT 1 FROM seguidores s WHERE s.origem = u.id AND s.destino = ?)"
            : " AND EXISTS (SELECT 1 FROM seguidores s WHERE s.destino = u.id AND s.origem = ?)";
        return consultar(PERFIL + VISIVEL + filtro + " ORDER BY u.nickname, u.id LIMIT ? OFFSET ?",
            ator, ator, ator, ator, alvo, tamanho, (long) pagina * tamanho);
    }

    private void validarAtor(Long ator) {
        moderacao.verificarAcesso(ator);
        if (contar("SELECT COUNT(*) FROM usuarios WHERE id = ? AND tipo <> 'DEMO'", ator) == 0) {
            throw erro(HttpStatus.FORBIDDEN, "Interacao indisponivel");
        }
    }

    private void bloquearLinhas(Long ator, Long alvo) {
        if (ator.equals(alvo)) {
            throw erro(HttpStatus.BAD_REQUEST, "Interacao com o proprio perfil indisponivel");
        }
        List<Long> ids = db.queryForList(
            "SELECT id FROM usuarios WHERE id IN (?, ?) AND tipo <> 'DEMO' ORDER BY id FOR UPDATE",
            Long.class, ator, alvo);
        if (ids.size() != 2) {
            throw erro(HttpStatus.NOT_FOUND, "Perfil indisponivel");
        }
        validarAtor(ator);
    }

    public boolean impedido(Long ator, Long alvo) {
        return contar("""
            SELECT COUNT(*) FROM bloqueios WHERE (origem = ? AND destino = ?)
                OR (origem = ? AND destino = ?)
            """, ator, alvo, alvo, ator) > 0;
    }

    @Transactional
    public void seguir(Long ator, Long alvo, boolean ativo) {
        bloquearLinhas(ator, alvo);
        if (!ativo) {
            db.update("DELETE FROM seguidores WHERE origem = ? AND destino = ?", ator, alvo);
            return;
        }
        moderacao.verificarRestricao(ator, "SEGUIDORES");
        if (impedido(ator, alvo)) {
            throw erro(HttpStatus.FORBIDDEN, "Interacao indisponivel");
        }
        if (contar("SELECT COUNT(*) FROM seguidores WHERE origem = ? AND destino = ?", ator, alvo) == 0) {
            db.update("INSERT INTO seguidores (origem, destino) VALUES (?, ?)", ator, alvo);
            NotificacaoEventos.registrar(db, ator, alvo, "começou a seguir você.", "/perfil", ator, "bi-person-plus");
        }
    }

    @Transactional
    public void bloquear(Long ator, Long alvo, boolean ativo) {
        bloquearLinhas(ator, alvo);
        if (!ativo) {
            db.update("DELETE FROM bloqueios WHERE origem = ? AND destino = ?", ator, alvo);
            return;
        }
        db.update("""
            INSERT INTO bloqueios (origem, destino) VALUES (?, ?)
            ON DUPLICATE KEY UPDATE data = bloqueios.data
            """, ator, alvo);
        db.update("""
            DELETE FROM seguidores WHERE (origem = ? AND destino = ?)
                OR (origem = ? AND destino = ?)
            """, ator, alvo, alvo, ator);
    }

    public List<Leitor> bloqueados(Long ator, int pagina, int tamanho) {
        validarAtor(ator);
        validarPagina(pagina, tamanho);
        return consultar(PERFIL + """
            AND EXISTS (SELECT 1 FROM bloqueios b WHERE b.origem = ? AND b.destino = u.id)
            ORDER BY u.nickname, u.id LIMIT ? OFFSET ?
            """, ator, ator, ator, tamanho, (long) pagina * tamanho);
    }

    private PermissaoMensagens permissao(Long id) {
        return db.query("SELECT permissao_mensagens FROM privacidade WHERE usuario_id = ?",
            (rs, n) -> PermissaoMensagens.valueOf(rs.getString(1)), id)
            .stream().findFirst().orElse(PermissaoMensagens.TODOS);
    }

    public Privacidade privacidade(Long ator) {
        validarAtor(ator);
        return new Privacidade(permissao(ator));
    }

    @Transactional
    public Privacidade salvarPrivacidade(Long ator, Privacidade dados) {
        validarAtor(ator);
        db.update("""
            INSERT INTO privacidade (usuario_id, permissao_mensagens) VALUES (?, ?)
            ON DUPLICATE KEY UPDATE permissao_mensagens = ?
            """, ator, dados.permissaoMensagens().name(), dados.permissaoMensagens().name());
        return dados;
    }

    public boolean podeEnviarMensagem(Long ator, Long alvo) {
        if (ator.equals(alvo) || impedido(ator, alvo)
            || contar("SELECT COUNT(*) FROM usuarios WHERE id IN (?, ?) AND tipo <> 'DEMO'", ator, alvo) != 2) {
            return false;
        }
        try {
            moderacao.verificarRestricao(ator, "CHAT");
            moderacao.verificarAcesso(alvo);
        } catch (ResponseStatusException e) {
            if (e.getStatusCode().value() == 403) {
                return false;
            }
            throw e;
        }
        return switch (permissao(alvo)) {
            case TODOS -> true;
            case NINGUEM -> false;
            case SEGUIDOS -> contar("SELECT COUNT(*) FROM seguidores WHERE origem = ? AND destino = ?", alvo, ator) > 0;
        };
    }
}
