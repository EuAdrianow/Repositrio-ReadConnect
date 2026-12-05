package com.readconnect.backend.controller;
import com.readconnect.backend.service.*;
import com.readconnect.backend.enums.TipoUsuario;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.access.prepost.PreAuthorize;
@RestController @RequestMapping("/api/usuarios") public class UsuarioController {
    private final UsuarioService service;
    public UsuarioController(UsuarioService service) {
        this.service=service;
    }
    public record Edicao(@NotBlank @Size(min=3,max=100) String nome,@NotBlank @Size(min=3,max=30) String nickname,@NotNull @Size(max=500) String biografia) {
    }
    public record Senha(@NotBlank @Size(max=128) String senhaAtual,@NotNull @Size(min=8,max=128) String novaSenha) {
    }
    public record Exclusao(@NotBlank @Size(max=128) String senha,@NotBlank @Size(max=20) String confirmacao) {
    }
    public record Cargo(@NotNull TipoUsuario tipo) {
    }
    @GetMapping("/{id}") public UsuarioService.PerfilPublico perfil(@AuthenticationPrincipal AuthService.Perfil p,@PathVariable Long id) {
        return service.perfil(p.id(),id);
    }
    @PutMapping("/me") @PreAuthorize("hasAnyRole('LEITOR','ADMIN','SUPER_ADMIN')") public AuthService.Perfil editar(@AuthenticationPrincipal AuthService.Perfil p,@Valid @RequestBody Edicao d) {
        return service.editar(p.id(),d.nome(),d.nickname(),d.biografia());
    }
    @PutMapping("/me/senha") @PreAuthorize("hasAnyRole('LEITOR','ADMIN','SUPER_ADMIN')") @ResponseStatus(HttpStatus.NO_CONTENT) public void senha(@AuthenticationPrincipal AuthService.Perfil p,@Valid @RequestBody Senha d) {
        service.alterarSenha(p.id(),d.senhaAtual(),d.novaSenha());
    }
    @DeleteMapping("/me") @PreAuthorize("hasAnyRole('LEITOR','ADMIN')") @ResponseStatus(HttpStatus.NO_CONTENT) public void excluir(@AuthenticationPrincipal AuthService.Perfil p,@Valid @RequestBody Exclusao d) {
        service.excluir(p.id(),d.senha(),d.confirmacao());
    }
    @PatchMapping("/{id}/cargo") @PreAuthorize("hasRole('SUPER_ADMIN')") @ResponseStatus(HttpStatus.NO_CONTENT) public void cargo(@AuthenticationPrincipal AuthService.Perfil p,@PathVariable Long id,@Valid @RequestBody Cargo d) {
        service.cargo(p.id(),id,d.tipo());
    }
}
