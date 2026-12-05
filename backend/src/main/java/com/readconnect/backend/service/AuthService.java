package com.readconnect.backend.service;
import com.readconnect.backend.entity.Usuario;
import com.readconnect.backend.enums.TipoUsuario;
import com.readconnect.backend.repository.UsuarioRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.*;
import java.security.*;
import java.util.*;
@Service public class AuthService {
    public static final String ROOT="dridri2597@gmail.com";
    private final UsuarioRepository users;
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;
    private final ModeracaoService moderacao;
    private final SecureRandom random=new SecureRandom();
    private final String dummy;
    public AuthService(UsuarioRepository users,JdbcTemplate db,PasswordEncoder encoder,ModeracaoService moderacao) {
        this.moderacao=moderacao;
        this.users=users;
        this.db=db;
        this.encoder=encoder;
        this.dummy=encoder.encode(UUID.randomUUID().toString());
    }
    public record Perfil(Long id,String nome,String nickname,String email,String fotoUrl,String biografia,LocalDateTime dataCadastro,TipoUsuario tipo) {
        public static Perfil of(Usuario u) {
            return new Perfil(u.getId(),u.getNome(),u.getNickname(),u.getEmail(),u.getFotoUrl(),u.getBiografia(),u.getDataCadastro(),u.getTipo());
        }
    }
    public record Sessao(String token,LocalDateTime expiraEm,Perfil usuario) {
    }
    private static ResponseStatusException error(HttpStatus s,String m) {
        return new ResponseStatusException(s,m);
    }
    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        }
        catch(NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
    private static LocalDateTime now() {
        return LocalDateTime.now(Clock.systemUTC());
    }
    private Sessao issue(Usuario u) {
        byte[] b=new byte[32];
        random.nextBytes(b);
        String token=Base64.getUrlEncoder().withoutPadding().encodeToString(b);
        LocalDateTime expiry=now().plusHours(12);
        db.update("INSERT INTO sessoes(usuario_id,token_hash,expira_em) VALUES (?,?,?)",u.getId(),hash(token),expiry);
        return new Sessao(token,expiry,Perfil.of(u));
    }
    @Transactional public Sessao cadastro(String nome,String nick,String email,String senha) {
        email=email.trim().toLowerCase(Locale.ROOT);
        nome=nome.trim();
        nick=nick.trim();
        if(nome.length()<3||!nick.matches("[a-zA-Z0-9._]{3,30}")||nick.equalsIgnoreCase("visitante"))throw error(HttpStatus.BAD_REQUEST,"Nome ou nickname inválido");
        if(nick.equalsIgnoreCase("ReadConnectRoot")||email.equals(ROOT)||email.equals("leitor@readconnect.com")||users.findByEmailIgnoreCase(email).isPresent()||users.existsByNicknameIgnoreCase(nick))throw error(HttpStatus.CONFLICT,"E-mail ou nickname indisponível");
        moderacao.verificarIdentificador("EMAIL",email);
        moderacao.verificarIdentificador("NICKNAME",nick);
        return issue(users.saveAndFlush(new Usuario(nome,nick,email,encoder.encode(senha),TipoUsuario.LEITOR)));
    }
    @Transactional public Long identificarParaRecurso(String email,String senha) {
        Usuario u=users.buscarParaLogin(email.trim()).orElse(null);
        boolean valid=encoder.matches(senha,u==null?dummy:u.getSenhaHash());
        if(u==null||!valid||u.getTipo()==TipoUsuario.DEMO)throw error(HttpStatus.UNAUTHORIZED,"Credenciais inválidas");
        return u.getId();
    }
    @Transactional public Sessao login(String email,String senha) {
        Usuario u=users.buscarParaLogin(email.trim()).orElse(null);
        boolean valid=encoder.matches(senha,u==null?dummy:u.getSenhaHash());
        if(u==null||!valid||u.getTipo()==TipoUsuario.DEMO)throw error(HttpStatus.UNAUTHORIZED,"Credenciais inválidas");
        moderacao.verificarAcesso(u.getId());
        return issue(u);
    }
    private String token(String header) {
        if(header==null||!header.matches("Bearer [A-Za-z0-9_-]{43}"))throw error(HttpStatus.UNAUTHORIZED,"Sessão inválida");
        return hash(header.substring(7));
    }
    @Transactional(readOnly=true) public Perfil me(String header) {
        var ids=db.queryForList("SELECT usuario_id FROM sessoes WHERE token_hash=? AND expira_em>?",Long.class,token(header),now());
        if(ids.isEmpty())throw error(HttpStatus.UNAUTHORIZED,"Sessão inválida ou expirada");
        moderacao.verificarAcesso(ids.get(0));
        return Perfil.of(users.findById(ids.get(0)).orElseThrow(()->error(HttpStatus.UNAUTHORIZED,"Sessão inválida")));
    }
    @Transactional public void logout(String header) {
        db.update("DELETE FROM sessoes WHERE token_hash=?",token(header));
    }
    @Transactional public Sessao demo() {
        Usuario u=users.findByEmailIgnoreCase("leitor@readconnect.com").filter(x->x.getTipo()==TipoUsuario.DEMO).orElseThrow(()->error(HttpStatus.SERVICE_UNAVAILABLE,"Demo indisponivel"));
        return issue(u);
    }
    @Transactional public void logoutTodos(Long id) {
        db.update("DELETE FROM sessoes WHERE usuario_id=?",id);
    }
    @org.springframework.scheduling.annotation.Scheduled(fixedDelay=3600000)
    @Transactional public void limparSessoes() {
        db.update("DELETE FROM sessoes WHERE expira_em<=?",now());
    }
}
