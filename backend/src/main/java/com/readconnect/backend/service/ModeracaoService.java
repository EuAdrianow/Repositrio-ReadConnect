package com.readconnect.backend.service;
import org.springframework.stereotype.Service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.*;
import java.util.*;
@Service public class ModeracaoService {
    private final JdbcTemplate db;
    public ModeracaoService(JdbcTemplate db) {
        this.db=db;
    }
    private static final String ATIVA="p.data_revogacao IS NULL AND (p.data_termino IS NULL OR p.data_termino>UTC_TIMESTAMP(6))";
    private static final Set<String> FUNCOES=Set.of("ANALISES","COMENTARIOS","CURTIDAS","SEGUIDORES","CHAT");
    private ResponseStatusException erro(HttpStatus s,String m) {
        return new ResponseStatusException(s,m);
    }
    private Map<String,Object> conta(Long id) {
        var r=db.queryForList("SELECT tipo,email,nickname FROM usuarios WHERE id=? FOR UPDATE",id);
        if(r.isEmpty())throw erro(HttpStatus.NOT_FOUND,"Usuario inexistente");
        return r.get(0);
    }
    void hierarquia(Long ator,Long alvo) {
        String a=conta(ator).get("tipo").toString();
        String b=conta(alvo).get("tipo").toString();
        if(ator.equals(alvo)||!(a.equals("SUPER_ADMIN")&&(b.equals("ADMIN")||b.equals("LEITOR"))||a.equals("ADMIN")&&b.equals("LEITOR")))throw erro(HttpStatus.FORBIDDEN,"Conta protegida ou acesso negado");
    }
    @Transactional(readOnly=true) public List<Map<String,Object>> listar(Long ator) {
        var cargo=db.queryForObject("SELECT tipo FROM usuarios WHERE id=?",String.class,ator);
        if(!Set.of("ADMIN","SUPER_ADMIN").contains(cargo))throw erro(HttpStatus.FORBIDDEN,"Acesso negado");
        return db.queryForList("SELECT u.id,u.nome,u.nickname,u.email,u.tipo, CASE WHEN EXISTS(SELECT 1 FROM punicoes_usuarios p WHERE p.usuario_id=u.id AND p.tipo='BANIMENTO' AND "+ATIVA+") THEN 'BANIDO' WHEN EXISTS(SELECT 1 FROM punicoes_usuarios p WHERE p.usuario_id=u.id AND p.tipo='SUSPENSAO' AND "+ATIVA+") THEN 'SUSPENSO' WHEN EXISTS(SELECT 1 FROM punicoes_usuarios p WHERE p.usuario_id=u.id AND p.tipo='RESTRICAO' AND "+ATIVA+") THEN 'RESTRITO' ELSE 'NORMAL' END AS situacao FROM usuarios u WHERE u.id<>? AND (u.tipo='LEITOR' OR (u.tipo='ADMIN' AND ?='SUPER_ADMIN')) ORDER BY u.nome,u.id",ator,cargo);
    }
    public void verificarAcesso(Long id) {
        if(db.queryForObject("SELECT COUNT(*) FROM punicoes_usuarios p WHERE usuario_id=? AND tipo IN ('SUSPENSAO','BANIMENTO') AND "+ATIVA,Long.class,id)>0)throw erro(HttpStatus.FORBIDDEN,"Conta suspensa ou banida");
    }
    public void verificarIdentificador(String tipo,String valor) {
        if(db.queryForObject("SELECT COUNT(*) FROM identificadores_bloqueados i JOIN punicoes_usuarios p ON p.id=i.punicao_id WHERE i.tipo=? AND i.valor=? AND "+ATIVA,Long.class,tipo,valor)>0)throw erro(HttpStatus.CONFLICT,"E-mail ou nickname indisponivel");
    }
    public void verificarRestricao(Long id,String funcao) {
        verificarAcesso(id);
        if(!FUNCOES.contains(funcao))throw new IllegalArgumentException("Funcao desconhecida");
        if(db.queryForObject("SELECT COUNT(*) FROM punicoes_usuarios p WHERE usuario_id=? AND tipo='RESTRICAO' AND FIND_IN_SET(?,funcionalidades_bloqueadas)>0 AND "+ATIVA,Long.class,id,funcao)>0)throw erro(HttpStatus.FORBIDDEN,"Funcionalidade temporariamente restrita");
    }
    @Transactional public void aplicar(Long ator,Long alvo,String tipo,String motivo,Instant termino,Set<String> funcoes) {
        hierarquia(ator,alvo);
        if(tipo==null||!Set.of("ADVERTENCIA","RESTRICAO","SUSPENSAO","BANIMENTO").contains(tipo)||motivo==null||motivo.isBlank()||motivo.length()>1000)throw erro(HttpStatus.BAD_REQUEST,"Punicao invalida");
        boolean temporaria=tipo.equals("RESTRICAO")||tipo.equals("SUSPENSAO");
        if(temporaria?(termino==null||!termino.isAfter(Instant.now())||termino.isAfter(Instant.now().plus(3650,java.time.temporal.ChronoUnit.DAYS))):termino!=null)throw erro(HttpStatus.BAD_REQUEST,"Prazo invalido");
        if(funcoes==null)funcoes=Set.of();
        if(!FUNCOES.containsAll(funcoes)||(tipo.equals("RESTRICAO")?funcoes.isEmpty():!funcoes.isEmpty()))throw erro(HttpStatus.BAD_REQUEST,"Restricoes invalidas");
        var key=new org.springframework.jdbc.support.GeneratedKeyHolder();
        String lista=String.join(",",funcoes);
        LocalDateTime fim=termino==null?null:LocalDateTime.ofInstant(termino,ZoneOffset.UTC);
        db.update(c-> {
            var ps=c.prepareStatement("INSERT INTO punicoes_usuarios(usuario_id,administrador_id,tipo,motivo,data_inicio,data_termino,funcionalidades_bloqueadas) VALUES (?,?,?,?,UTC_TIMESTAMP(6),?,?)",java.sql.Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1,alvo);
            ps.setLong(2,ator);
            ps.setString(3,tipo);
            ps.setString(4,motivo.trim());
            ps.setObject(5,fim);
            ps.setString(6,lista);
            return ps;
        },key);
        if(tipo.equals("SUSPENSAO")||tipo.equals("BANIMENTO")||tipo.equals("RESTRICAO")) {
            var u=conta(alvo);
            long id=Objects.requireNonNull(key.getKey()).longValue();
            db.update("INSERT INTO identificadores_bloqueados VALUES (?,?,?)",id,"EMAIL",u.get("email"));
            db.update("INSERT INTO identificadores_bloqueados VALUES (?,?,?)",id,"NICKNAME",u.get("nickname"));
        }
        if(tipo.equals("SUSPENSAO")||tipo.equals("BANIMENTO"))db.update("DELETE FROM sessoes WHERE usuario_id=?",alvo);
        db.update("INSERT INTO logs_administrativos(ator_id,acao,alvo_id) VALUES (?,?,?)",ator,"PUNICAO_"+tipo,alvo);
        notificar(alvo,"Punicao administrativa: "+tipo+". Consulte seu historico de moderacao.");
    }
    @Transactional public void revogar(Long ator,Long id,String motivo) {
        if(motivo==null||motivo.isBlank()||motivo.length()>1000)throw erro(HttpStatus.BAD_REQUEST,"Motivo invalido");
        String cargo=conta(ator).get("tipo").toString();
        var rows=db.queryForList("SELECT usuario_id,administrador_id FROM punicoes_usuarios WHERE id=?",id);
        if(rows.isEmpty())throw erro(HttpStatus.NOT_FOUND,"Punicao inexistente");
        var p=rows.get(0);
        long alvo=((Number)p.get("usuario_id")).longValue();
        if(!cargo.equals("SUPER_ADMIN")) {
            hierarquia(ator,alvo);
            if(!cargo.equals("ADMIN")||((Number)p.get("administrador_id")).longValue()!=ator)throw erro(HttpStatus.FORBIDDEN,"Acesso negado");
        }
        int n=db.update("UPDATE punicoes_usuarios SET data_revogacao=UTC_TIMESTAMP(6),revogado_por=?,motivo_revogacao=? WHERE id=? AND data_revogacao IS NULL",ator,motivo.trim(),id);
        if(n==0)throw erro(HttpStatus.CONFLICT,"Punicao ja revogada");
        db.update("INSERT INTO logs_administrativos(ator_id,acao,alvo_id) VALUES (?,?,?)",ator,"REVOGAR_PUNICAO",alvo);
        notificar(alvo,"Uma punicao foi revogada.");
    }
    @Transactional public List<Map<String,Object>> historico(Long ator,Long alvo) {
        hierarquia(ator,alvo);
        return db.queryForList("SELECT p.*, ("+ATIVA+") AS ativa FROM punicoes_usuarios p WHERE usuario_id=? ORDER BY id DESC",alvo);
    }
    void notificar(Long id,String texto) {
        db.update("INSERT INTO notificacoes(id,usuario_id,texto,rota,icone,data) SELECT ?,id,?,JSON_ARRAY('/perfil',id),'bi-shield-exclamation',UTC_TIMESTAMP(6) FROM usuarios WHERE id=?",UUID.randomUUID().toString(),texto,id);
    }
    public List<Map<String,Object>> minhas(Long id) {
        return db.queryForList("SELECT id,tipo,motivo,data_inicio,data_termino,funcionalidades_bloqueadas,data_revogacao FROM punicoes_usuarios WHERE usuario_id=? ORDER BY id DESC",id);
    }
}
