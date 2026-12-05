package com.readconnect.backend.controller;
import com.readconnect.backend.service.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.HttpStatus;
import java.time.Instant;
import java.util.*;
@RestController @RequestMapping("/api/moderacao") public class ModeracaoController {
    private final ModeracaoService service;
    public ModeracaoController(ModeracaoService service) {
        this.service=service;
    }
    @GetMapping("/usuarios") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public List<Map<String,Object>> listar(@AuthenticationPrincipal AuthService.Perfil p) {
        return service.listar(p.id());
    }
    public record Punicao(String tipo,String motivo,Instant termino,Set<String> funcionalidades) {
    }
    public record Revogacao(String motivo) {
    }
    @PostMapping("/usuarios/{id}/punicoes") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void aplicar(@AuthenticationPrincipal AuthService.Perfil p,@PathVariable Long id,@RequestBody Punicao d) {
        service.aplicar(p.id(),id,d.tipo(),d.motivo(),d.termino(),d.funcionalidades());
    }
    @GetMapping("/usuarios/{id}/punicoes") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public List<Map<String,Object>> historico(@AuthenticationPrincipal AuthService.Perfil p,@PathVariable Long id) {
        return service.historico(p.id(),id);
    }
    @PatchMapping("/punicoes/{id}/revogar") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") @ResponseStatus(HttpStatus.NO_CONTENT) public void revogar(@AuthenticationPrincipal AuthService.Perfil p,@PathVariable Long id,@RequestBody Revogacao d) {
        service.revogar(p.id(),id,d.motivo());
    }
    @GetMapping("/me") @PreAuthorize("hasAnyRole('LEITOR','ADMIN','SUPER_ADMIN')") public List<Map<String,Object>> minhas(@AuthenticationPrincipal AuthService.Perfil p) {
        return service.minhas(p.id());
    }
}
