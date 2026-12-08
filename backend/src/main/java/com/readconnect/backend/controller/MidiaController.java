package com.readconnect.backend.controller;

import com.readconnect.backend.service.AuthService;
import com.readconnect.backend.service.MidiaService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.Map;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/midia")
public class MidiaController {
    private final MidiaService service;

    public record Dados(@NotNull MidiaService.Tipo tipo, @NotNull @Positive Long alvoId,
                        @NotBlank @Size(max = 30) String contentType, @Positive long bytes) {}

    public MidiaController(MidiaService service) { this.service = service; }

    @GetMapping("/disponibilidade")
    public Map<String, Boolean> disponibilidade() { return Map.of("habilitado", service.habilitado()); }

    @PostMapping("/uploads")
    public MidiaService.Autorizacao iniciar(@AuthenticationPrincipal AuthService.Perfil perfil, @Valid @RequestBody Dados dados) {
        return service.iniciar(perfil.id(), dados.tipo(), dados.alvoId(), dados.contentType(), dados.bytes());
    }

    @PostMapping("/uploads/{id}/confirmar")
    public MidiaService.Resultado confirmar(@AuthenticationPrincipal AuthService.Perfil perfil, @PathVariable String id) {
        return service.confirmar(perfil.id(), id);
    }

    @DeleteMapping("/{tipo}/{alvo}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remover(@AuthenticationPrincipal AuthService.Perfil perfil, @PathVariable MidiaService.Tipo tipo,
                        @PathVariable Long alvo, @RequestParam(required = false) String id) {
        service.remover(perfil.id(), tipo, alvo, id);
    }

    @GetMapping("/publica/{id}")
    public ResponseEntity<Void> publica(@PathVariable String id) {
        return ResponseEntity.status(HttpStatus.FOUND).location(service.publica(id)).cacheControl(CacheControl.noStore()).build();
    }
}
