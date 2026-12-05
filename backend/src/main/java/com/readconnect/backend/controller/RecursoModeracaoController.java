package com.readconnect.backend.controller;
import com.readconnect.backend.service.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.HttpStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
@RestController @RequestMapping("/api/moderacao/recursos") public class RecursoModeracaoController {
    private final RecursoModeracaoService service;
    public RecursoModeracaoController(RecursoModeracaoService service) {
        this.service=service;
    }
    public record Credenciais(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(max=128) String senha) {
    }
    public record Envio(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(max=128) String senha,@NotNull Long punicaoId,@NotBlank @Size(max=2000) String justificativa) {
    }
    public record Decisao(@NotNull Boolean aceitar,@NotBlank @Size(max=1000) String resposta) {
    }
    @PostMapping("/consultar") public Map<String,Object> consultar(@Valid @RequestBody Credenciais d) {
        return service.consultar(d.email(),d.senha());
    }
    @PostMapping("/enviar") @ResponseStatus(HttpStatus.NO_CONTENT) public void enviar(@Valid @RequestBody Envio d) {
        service.enviar(d.email(),d.senha(),d.punicaoId(),d.justificativa());
    }
    @GetMapping @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public List<Map<String,Object>> listar(@AuthenticationPrincipal AuthService.Perfil p) {
        return service.listar(p.id());
    }
    @PatchMapping("/{id}") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") @ResponseStatus(HttpStatus.NO_CONTENT) public void decidir(@AuthenticationPrincipal AuthService.Perfil p,@PathVariable Long id,@Valid @RequestBody Decisao d) {
        service.decidir(p.id(),id,d.aceitar(),d.resposta());
    }
}
