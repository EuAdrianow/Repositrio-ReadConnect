package com.readconnect.backend.service;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
@Service public class RecursoModeracaoService {
    private final JdbcTemplate db;
    private final AuthService auth;
    private final ModeracaoService mod;
    public RecursoModeracaoService(JdbcTemplate db,AuthService auth,ModeracaoService mod) {
        this.db=db;
        this.auth=auth;
        this.mod=mod;
    }
    private ResponseStatusException erro(HttpStatus s,String m) {
        return new ResponseStatusException(s,m);
    }
    @Transactional public Map<String,Object> consultar(String email,String senha) {
        Long id=auth.identificarParaRecurso(email,senha);
        return Map.of("punicoes",mod.minhas(id),"recursos",db.queryForList("SELECT id,punicao_id,justificativa,situacao,data_envio,resposta,data_decisao FROM recursos_punicoes WHERE usuario_id=? ORDER BY id DESC",id));
    }
    @Transactional public void enviar(String email,String senha,Long punicao,String texto) {
        Long id=auth.identificarParaRecurso(email,senha);
        if(punicao==null||texto==null||texto.isBlank()||texto.length()>2000)throw erro(HttpStatus.BAD_REQUEST,"Recurso invalido");
        var p=db.queryForList("SELECT id FROM punicoes_usuarios WHERE id=? AND usuario_id=? AND data_revogacao IS NULL AND (data_termino IS NULL OR data_termino>UTC_TIMESTAMP(6)) FOR UPDATE",punicao,id);
        if(p.isEmpty())throw erro(HttpStatus.NOT_FOUND,"Punicao vigente inexistente");
        db.update("INSERT INTO recursos_punicoes(punicao_id,usuario_id,justificativa) VALUES (?,?,?)",punicao,id,texto.trim());
    }
    @Transactional(readOnly=true) public List<Map<String,Object>> listar(Long ator) {
        return db.queryForList("SELECT r.*,u.nickname,p.tipo,p.motivo FROM recursos_punicoes r JOIN usuarios u ON u.id=r.usuario_id JOIN punicoes_usuarios p ON p.id=r.punicao_id JOIN usuarios a ON a.id=? WHERE a.tipo='SUPER_ADMIN' OR (a.tipo='ADMIN' AND u.tipo='LEITOR' AND p.administrador_id=a.id) ORDER BY r.id DESC",ator);
    }
    @Transactional public void decidir(Long ator,Long id,boolean aceitar,String resposta) {
        if(resposta==null||resposta.isBlank()||resposta.length()>1000)throw erro(HttpStatus.BAD_REQUEST,"Resposta invalida");
        var rows=db.queryForList("SELECT r.usuario_id,r.punicao_id,p.administrador_id FROM recursos_punicoes r JOIN punicoes_usuarios p ON p.id=r.punicao_id WHERE r.id=?",id);
        if(rows.isEmpty())throw erro(HttpStatus.NOT_FOUND,"Recurso inexistente");
        var r=rows.get(0);
        long alvo=((Number)r.get("usuario_id")).longValue();
        mod.hierarquia(ator,alvo);
        String cargo=db.queryForObject("SELECT tipo FROM usuarios WHERE id=?",String.class,ator);
        if(!"SUPER_ADMIN".equals(cargo)&&((Number)r.get("administrador_id")).longValue()!=ator.longValue())throw erro(HttpStatus.FORBIDDEN,"Acesso negado");
        int n=db.update("UPDATE recursos_punicoes SET situacao=?,resposta=?,decidido_por=?,data_decisao=UTC_TIMESTAMP(6) WHERE id=? AND situacao='PENDENTE'",aceitar?"ACEITO":"RECUSADO",resposta.trim(),ator,id);
        if(n==0)throw erro(HttpStatus.CONFLICT,"Recurso ja decidido");
        if(aceitar) {
            Long p=((Number)r.get("punicao_id")).longValue();
            if(db.queryForObject("SELECT COUNT(*) FROM punicoes_usuarios WHERE id=? AND data_revogacao IS NULL",Long.class,p)>0)mod.revogar(ator,p,resposta);
        }
        mod.notificar(alvo,aceitar?"Seu recurso foi aceito.":"Seu recurso foi recusado.");
        db.update("INSERT INTO logs_administrativos(ator_id,acao,alvo_id) VALUES (?,?,?)",ator,aceitar?"RECURSO_ACEITO":"RECURSO_RECUSADO",alvo);
    }
}
