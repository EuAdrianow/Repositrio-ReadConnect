package com.readconnect.backend.service;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import com.readconnect.backend.repository.UsuarioRepository;
import com.readconnect.backend.enums.TipoUsuario;
import java.time.LocalDateTime;
import java.util.*;
@Service public class UsuarioService {
    private final ModeracaoService moderacao;
    private final JdbcTemplate db;
    private final UsuarioRepository users;
    private final PasswordEncoder encoder;
    public UsuarioService(JdbcTemplate db, UsuarioRepository users, PasswordEncoder encoder,ModeracaoService moderacao) {
        this.moderacao=moderacao;
        this.db=db;
        this.users=users;
        this.encoder=encoder;
    }
    private ResponseStatusException erro(HttpStatus s,String m) {
        return new ResponseStatusException(s,m);
    }
    private record Conta(String senha,String tipo) {
    }
    private Conta lock(Long id) {
        var rows=db.query("SELECT senha_hash,tipo FROM usuarios WHERE id=? FOR UPDATE",(r,n)->new Conta(r.getString(1),r.getString(2)),id);
        if(rows.isEmpty())throw erro(HttpStatus.NOT_FOUND,"Usuario inexistente");
        return rows.get(0);
    }
    private Conta pessoal(Long id) {
        Conta c=lock(id);
        moderacao.verificarAcesso(id);
        if(c.tipo().equals("DEMO"))throw erro(HttpStatus.FORBIDDEN,"Conta de demonstracao");
        return c;
    }
    private void senha(Conta c,String atual) {
        if(!encoder.matches(atual,c.senha()))throw erro(HttpStatus.UNAUTHORIZED,"Senha atual incorreta");
    }
    public record PerfilPublico(Long id,String nome,String nickname,String fotoUrl,String biografia,LocalDateTime dataCadastro,TipoUsuario tipo) {
    }
    @Transactional(readOnly=true) public PerfilPublico perfil(Long ator,Long id) {
        if(!ator.equals(id)&&db.queryForObject("SELECT COUNT(*) FROM bloqueios WHERE (origem=? AND destino=?) OR (origem=? AND destino=?)",Long.class,ator,id,id,ator)>0)throw erro(HttpStatus.NOT_FOUND,"Perfil indisponivel");
        var u=users.findById(id).orElseThrow(()->erro(HttpStatus.NOT_FOUND,"Perfil indisponivel"));
        return new PerfilPublico(u.getId(),u.getNome(),u.getNickname(),u.getFotoUrl(),u.getBiografia(),u.getDataCadastro(),u.getTipo());
    }
    @Transactional public AuthService.Perfil editar(Long id,String nome,String nick,String bio) {
        pessoal(id);
        nome=nome.trim();
        nick=nick.trim();
        if(nome.length()<3||!nick.matches("[a-zA-Z0-9._]{3,30}")||nick.equalsIgnoreCase("visitante")||nick.equalsIgnoreCase("ReadConnectRoot")&&!lock(id).tipo().equals("SUPER_ADMIN"))throw erro(HttpStatus.BAD_REQUEST,"Nome ou nickname invalido");
        if(!users.findById(id).orElseThrow().getNickname().equalsIgnoreCase(nick)) {
            moderacao.verificarIdentificador("NICKNAME",users.findById(id).orElseThrow().getNickname());
            moderacao.verificarIdentificador("NICKNAME",nick);
        }
        db.update("UPDATE usuarios SET nome=?,nickname=?,biografia=? WHERE id=?",nome,nick,bio.trim(),id);
        return AuthService.Perfil.of(users.findById(id).orElseThrow());
    }
    @Transactional public void alterarSenha(Long id,String atual,String nova) {
        Conta c=pessoal(id);
        senha(c,atual);
        db.update("UPDATE usuarios SET senha_hash=? WHERE id=?",encoder.encode(nova),id);
        revogar(id);
    }
    private void revogar(Long id) {
        db.update("DELETE FROM sessoes WHERE usuario_id=?",id);
    }
    @Transactional public void excluir(Long id,String atual,String confirmacao) {
        Conta c=pessoal(id);
        if(c.tipo().equals("SUPER_ADMIN"))throw erro(HttpStatus.FORBIDDEN,"Conta protegida");
        if(!"EXCLUIR".equals(confirmacao))throw erro(HttpStatus.BAD_REQUEST,"Confirmacao invalida");
        senha(c,atual);
        db.update("INSERT INTO arquivos_pendentes_exclusao(objeto_s3) SELECT a.objeto_s3 FROM anexos a JOIN analises b ON a.analise_id=b.id WHERE b.usuario_id=? ON DUPLICATE KEY UPDATE objeto_s3=arquivos_pendentes_exclusao.objeto_s3",id);
        MidiaService.enfileirarUrl(db, db.queryForObject("SELECT foto_url FROM usuarios WHERE id = ?", String.class, id));
        MidiaService.enfileirarUrl(db, db.queryForObject("SELECT banner_url FROM usuarios WHERE id = ?", String.class, id));
        db.update("DELETE FROM usuarios WHERE id=?",id);
    }
    @Transactional public void cargo(Long ator,Long alvo,TipoUsuario tipo) {
        if(!lock(ator).tipo().equals("SUPER_ADMIN"))throw erro(HttpStatus.FORBIDDEN,"Acesso negado");
        if(tipo!=TipoUsuario.ADMIN&&tipo!=TipoUsuario.LEITOR)throw erro(HttpStatus.BAD_REQUEST,"Cargo invalido");
        Conta c=lock(alvo);
        if(!c.tipo().equals("ADMIN")&&!c.tipo().equals("LEITOR"))throw erro(HttpStatus.FORBIDDEN,"Conta protegida");
        if(c.tipo().equals(tipo.name()))return;
        db.update("UPDATE usuarios SET tipo=? WHERE id=?",tipo.name(),alvo);
        revogar(alvo);
        db.update("INSERT INTO logs_administrativos(ator_id,acao,alvo_id) VALUES (?,?,?)",ator,"ALTERAR_CARGO_"+tipo.name(),alvo);
    }
}
