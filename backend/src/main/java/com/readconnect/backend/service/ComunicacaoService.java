package com.readconnect.backend.service;

import com.readconnect.backend.dto.ComunicacaoDto.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ComunicacaoService {
    private final JdbcTemplate db;
    private final ComunidadeService comunidade;
    private final ModeracaoService moderacao;

    public ComunicacaoService(JdbcTemplate db, ComunidadeService comunidade, ModeracaoService moderacao) {
        this.db = db;
        this.comunidade = comunidade;
        this.moderacao = moderacao;
    }

    private ResponseStatusException erro(HttpStatus status, String texto) {
        return new ResponseStatusException(status, texto);
    }

    private long contar(String sql, Object... args) {
        return db.queryForObject(sql, Long.class, args);
    }

    private boolean admin(Long ator) {
        return contar("SELECT COUNT(*) FROM usuarios WHERE id = ? AND tipo IN ('ADMIN', 'SUPER_ADMIN')", ator) > 0;
    }

    private long offset(int pagina, int tamanho) {
        if (pagina < 0 || tamanho < 1 || tamanho > 100) {
            throw erro(HttpStatus.BAD_REQUEST, "Paginacao invalida");
        }
        return (long) pagina * tamanho;
    }

    @Transactional
    public Map<String, Object> enviar(Long ator, Mensagem dados) {
        db.queryForList("SELECT id FROM usuarios WHERE id IN (?, ?) ORDER BY id FOR UPDATE", Long.class, ator, dados.destino());
        if (!comunidade.podeEnviarMensagem(ator, dados.destino())) {
            throw erro(HttpStatus.FORBIDDEN, "Mensagem nao permitida");
        }
        String id = UUID.randomUUID().toString();
        db.update("INSERT INTO mensagens (id, origem, destino, texto) VALUES (?, ?, ?, ?)",
            id, ator, dados.destino(), dados.texto().strip());
        NotificacaoEventos.registrar(db, ator, dados.destino(), "enviou uma mensagem para você.", "/comunicacao", ator, "bi-chat-dots");
        return db.queryForMap("SELECT * FROM mensagens WHERE id = ?", id);
    }

    public List<Map<String, Object>> mensagens(Long ator, Long outro, int pagina, int tamanho) {
        if (comunidade.impedido(ator, outro)) {
            throw erro(HttpStatus.FORBIDDEN, "Conversa indisponivel");
        }
        return db.queryForList("""
            SELECT * FROM mensagens WHERE (origem = ? AND destino = ?) OR (origem = ? AND destino = ?)
            ORDER BY data DESC, id DESC LIMIT ? OFFSET ?
            """, ator, outro, outro, ator, tamanho, offset(pagina, tamanho));
    }

    public List<Map<String, Object>> conversas(Long ator, int pagina, int tamanho) {
        return db.queryForList("""
            SELECT u.id, u.nome, u.nickname, u.foto_url,
                (SELECT MAX(m.data) FROM mensagens m WHERE (m.origem = ? AND m.destino = u.id)
                    OR (m.destino = ? AND m.origem = u.id)) AS ultimaMensagem,
                (SELECT COUNT(*) FROM mensagens m WHERE m.origem = u.id AND m.destino = ? AND NOT m.lida) AS naoLidas
            FROM usuarios u WHERE u.id <> ? AND u.tipo <> 'DEMO'
                AND NOT EXISTS (SELECT 1 FROM bloqueios b WHERE (b.origem = ? AND b.destino = u.id)
                    OR (b.destino = ? AND b.origem = u.id))
                AND (EXISTS (SELECT 1 FROM seguidores s WHERE s.origem = ? AND s.destino = u.id)
                    OR EXISTS (SELECT 1 FROM mensagens m WHERE (m.origem = ? AND m.destino = u.id)
                        OR (m.destino = ? AND m.origem = u.id)))
            ORDER BY ultimaMensagem DESC, u.id LIMIT ? OFFSET ?
            """, ator, ator, ator, ator, ator, ator, ator, ator, ator, tamanho, offset(pagina, tamanho));
    }

    public void lerMensagens(Long ator, Long outro) {
        db.update("UPDATE mensagens SET lida = TRUE WHERE destino = ? AND origem = ?", ator, outro);
    }

    public long naoLidas(Long ator) {
        return contar("""
            SELECT COUNT(*) FROM mensagens m WHERE destino = ? AND NOT lida
                AND NOT EXISTS (SELECT 1 FROM bloqueios b WHERE (b.origem = m.origem AND b.destino = m.destino)
                    OR (b.destino = m.origem AND b.origem = m.destino))
            """, ator);
    }

    public List<Map<String, Object>> notificacoes(Long ator, int pagina, int tamanho) {
        return db.queryForList("""
            SELECT id, texto, rota, icone, data, lida FROM notificacoes
            WHERE usuario_id = ? AND NOT excluida ORDER BY data DESC, id LIMIT ? OFFSET ?
            """, ator, tamanho, offset(pagina, tamanho));
    }

    public void excluirTodas(Long ator) {
        db.update("UPDATE notificacoes SET excluida = TRUE WHERE usuario_id = ? AND NOT excluida", ator);
    }

    public long notificacoesNaoLidas(Long ator) {
        return contar("SELECT COUNT(*) FROM notificacoes WHERE usuario_id = ? AND NOT excluida AND NOT lida", ator);
    }

    public void atualizarNotificacao(Long ator, String id, boolean excluir) {
        String campo = excluir ? "excluida" : "lida";
        db.update("UPDATE notificacoes SET " + campo + " = TRUE WHERE usuario_id = ? AND id = ?", ator, id);
    }

    public void lerTodas(Long ator) {
        db.update("UPDATE notificacoes SET lida = TRUE WHERE usuario_id = ? AND NOT excluida", ator);
    }

    private String tabela(boolean sugestao) {
        return sugestao ? "sugestoes" : "chamados";
    }

    private Set<String> tipos(boolean sugestao) {
        return sugestao ? Set.of("Nova obra", "Nova categoria", "Nova funcionalidade", "Melhoria de funcionalidade", "Melhoria visual", "Outros")
            : Set.of("Problema técnico", "Minha conta", "Denunciar conteúdo", "Denunciar usuário", "Outros");
    }

    private Set<String> statuses(boolean sugestao) {
        return sugestao ? Set.of("Pendente", "Em análise", "Aprovada", "Implementada", "Rejeitada")
            : Set.of("Aberto", "Em atendimento", "Resolvido");
    }

    @Transactional
    public Map<String, Object> criar(Long ator, boolean sugestao, Registro dados) {
        moderacao.verificarAcesso(ator);
        if (!tipos(sugestao).contains(dados.tipo())) {
            throw erro(HttpStatus.BAD_REQUEST, "Tipo invalido");
        }
        String id = UUID.randomUUID().toString();
        String tabela = tabela(sugestao);
        db.update("INSERT INTO " + tabela + " (id, usuario_id, tipo, titulo, descricao) VALUES (?, ?, ?, ?, ?)",
            id, ator, dados.tipo(), dados.titulo().strip(), dados.descricao().strip());
        if (sugestao && dados.tipo().equals("Nova obra") && dados.obra() != null) {
            Map<String, String> obra = dados.obra();
            for (String valor : obra.values()) {
                if (valor != null && valor.length() > 500) {
                    throw erro(HttpStatus.BAD_REQUEST, "Dados da obra muito longos");
                }
            }
            db.update("""
                UPDATE sugestoes SET obra = JSON_OBJECT('titulo', ?, 'autor', ?, 'tipo', ?, 'categoria', ?, 'referencia', ?)
                WHERE id = ?
                """, obra.get("titulo"), obra.get("autor"), obra.get("tipo"), obra.get("categoria"), obra.get("referencia"), id);
        }
        return db.queryForMap("SELECT * FROM " + tabela + " WHERE id = ?", id);
    }

    public List<Map<String, Object>> listar(Long ator, boolean sugestao, boolean todos, int pagina, int tamanho) {
        if (todos && !admin(ator)) {
            throw erro(HttpStatus.FORBIDDEN, "Acesso negado");
        }
        String sql = "SELECT * FROM " + tabela(sugestao);
        long inicio = offset(pagina, tamanho);
        return todos ? db.queryForList(sql + " ORDER BY data DESC LIMIT ? OFFSET ?", tamanho, inicio)
            : db.queryForList(sql + " WHERE usuario_id = ? ORDER BY data DESC LIMIT ? OFFSET ?", ator, tamanho, inicio);
    }

    private Map<String, Object> registro(Long ator, boolean sugestao, String id, boolean lock) {
        List<Map<String, Object>> itens = db.queryForList("SELECT * FROM " + tabela(sugestao) + " WHERE id = ?" + (lock ? " FOR UPDATE" : ""), id);
        if (itens.isEmpty()) {
            throw erro(HttpStatus.NOT_FOUND, "Registro indisponivel");
        }
        Map<String, Object> item = itens.getFirst();
        if (!admin(ator) && !Objects.equals(item.get("usuario_id"), ator)) {
            throw erro(HttpStatus.NOT_FOUND, "Registro indisponivel");
        }
        return item;
    }

    public List<Map<String, Object>> respostas(Long ator, boolean sugestao, String id) {
        registro(ator, sugestao, id, false);
        return db.queryForList("SELECT * FROM respostas_" + tabela(sugestao) + " WHERE registro_id = ? ORDER BY data, id", id);
    }

    @Transactional
    public void responder(Long ator, boolean sugestao, String id, Resposta dados) {
        Map<String, Object> item = registro(ator, sugestao, id, true);
        boolean administrador = admin(ator);
        if (sugestao && !administrador || dados.status() != null && !administrador) {
            throw erro(HttpStatus.FORBIDDEN, "Acesso negado");
        }
        String texto = dados.texto() == null ? "" : dados.texto().strip();
        if (texto.isEmpty() && dados.status() == null) {
            throw erro(HttpStatus.BAD_REQUEST, "Informe resposta ou status");
        }
        if (!sugestao && !administrador && "Resolvido".equals(item.get("status"))) {
            throw erro(HttpStatus.CONFLICT, "Chamado resolvido");
        }
        String tabela = tabela(sugestao);
        if (dados.status() != null) {
            if (!statuses(sugestao).contains(dados.status())) {
                throw erro(HttpStatus.BAD_REQUEST, "Status invalido");
            }
            db.update("UPDATE " + tabela + " SET status = ?, status_atualizado_em = UTC_TIMESTAMP(6) WHERE id = ?", dados.status(), id);
        }
        if (!texto.isEmpty()) {
            db.update("INSERT INTO respostas_" + tabela + " (registro_id, autor_id, texto) VALUES (?, ?, ?)", id, ator, texto);
        }
        Object dono = item.get("usuario_id");
        if (administrador && dono != null && !Objects.equals(dono, ator)) {
            db.update("""
                INSERT INTO notificacoes (id, usuario_id, texto, rota, icone)
                VALUES (?, ?, ?, JSON_ARRAY(?), 'bi-chat-dots')
                """, UUID.randomUUID().toString(), dono, sugestao ? "Sua sugestão foi atualizada." : "Seu chamado foi atualizado.", sugestao ? "/sugestoes" : "/suporte");
        }
    }

    @Transactional
    public void excluirSugestao(Long ator, String id) {
        Map<String, Object> item = registro(ator, true, id, true);
        if (!Objects.equals(item.get("usuario_id"), ator) || !"Pendente".equals(item.get("status"))) {
            throw erro(HttpStatus.FORBIDDEN, "Apenas o autor pode excluir uma sugestão pendente");
        }
        db.update("DELETE FROM sugestoes WHERE id = ?", id);
    }
}
