package com.readconnect.backend.config;
import com.readconnect.backend.entity.Usuario;
import com.readconnect.backend.enums.TipoUsuario;
import com.readconnect.backend.repository.UsuarioRepository;
import com.readconnect.backend.service.AuthService;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.*;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.util.UUID;
@Configuration public class ContasEspeciais {
    @Bean ApplicationRunner provisionarContas(UsuarioRepository users,PasswordEncoder encoder,Environment env) {
        return args-> {
            var demo=users.findByEmailIgnoreCase("leitor@readconnect.com");
            if(demo.isEmpty()) users.saveAndFlush(new Usuario("Visitante","visitante","leitor@readconnect.com",encoder.encode(UUID.randomUUID().toString()),TipoUsuario.DEMO));
            else if(demo.get().getTipo()!=TipoUsuario.DEMO) throw new IllegalStateException("Conta demo conflitante");
            var root=users.findByEmailIgnoreCase(AuthService.ROOT);
            if(root.isPresent()) {
                if(root.get().getTipo()!=TipoUsuario.SUPER_ADMIN)throw new IllegalStateException("Conta raiz conflitante");
                return;
            }
            String senha=env.getProperty("READCONNECT_ROOT_PASSWORD","");
            if(senha.isEmpty()) {
                System.out.println("ReadConnect: conta raiz ainda nao provisionada");
                return;
            }
            if(senha.length()<12||senha.length()>128||senha.isBlank())throw new IllegalStateException("Senha raiz deve ter entre 12 e 128 caracteres");
            if(users.existsByNicknameIgnoreCase("ReadConnectRoot"))throw new IllegalStateException("Nickname raiz indisponivel");
            users.saveAndFlush(new Usuario("Administrador Raiz","ReadConnectRoot",AuthService.ROOT,encoder.encode(senha),TipoUsuario.SUPER_ADMIN));
        };
    }
}
