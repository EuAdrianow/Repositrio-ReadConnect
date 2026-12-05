package com.readconnect.backend.controller;
import com.readconnect.backend.service.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.access.prepost.PreAuthorize;
import java.util.Map;
@RestController @RequestMapping("/api/auth") public class AuthController {
    private final AuthService auth;
    public AuthController(AuthService auth) {
        this.auth=auth;
    }
    public record Cadastro(@NotBlank @Size(min=3,max=100) String nome,@NotBlank @Size(min=3,max=30) String nickname,@NotBlank @Email @Size(max=254) String email,@NotNull @Size(min=8,max=128) String senha) {
    }
    public record Login(@NotBlank @Email @Size(max=254) String email,@NotNull @Size(min=1,max=128) String senha) {
    }
    @PostMapping("/cadastro") @ResponseStatus(HttpStatus.CREATED) public AuthService.Sessao cadastro(@Valid @RequestBody Cadastro d) {
        return auth.cadastro(d.nome(),d.nickname(),d.email(),d.senha());
    }
    @PostMapping("/login") public AuthService.Sessao login(@Valid @RequestBody Login d) {
        return auth.login(d.email(),d.senha());
    }
    @GetMapping("/me") public AuthService.Perfil me(@AuthenticationPrincipal AuthService.Perfil perfil) {
        return perfil;
    }
    @PostMapping("/logout") @ResponseStatus(HttpStatus.NO_CONTENT) public void logout(@RequestHeader(value="Authorization",required=false) String h) {
        auth.logout(h);
    }
    @PostMapping("/demo") public AuthService.Sessao demo() {
        return auth.demo();
    }
    @PostMapping("/logout-todos") @PreAuthorize("!hasRole('DEMO')") @ResponseStatus(HttpStatus.NO_CONTENT) public void logoutTodos(@AuthenticationPrincipal AuthService.Perfil perfil) {
        auth.logoutTodos(perfil.id());
    }
    @GetMapping("/permissoes/admin") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public Map<String,Boolean> admin() {
        return Map.of("permitido",true);
    }
    @GetMapping("/permissoes/raiz") @PreAuthorize("hasRole('SUPER_ADMIN')") public Map<String,Boolean> raiz() {
        return Map.of("permitido",true);
    }
    @GetMapping("/permissoes/interacao") @PreAuthorize("hasAnyRole('LEITOR','ADMIN','SUPER_ADMIN')") public Map<String,Boolean> interacao() {
        return Map.of("permitido",true);
    }
}
