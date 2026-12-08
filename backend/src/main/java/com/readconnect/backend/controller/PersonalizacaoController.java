package com.readconnect.backend.controller;

import com.readconnect.backend.service.AuthService;
import com.readconnect.backend.service.PersonalizacaoService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/personalizacao")
public class PersonalizacaoController {
    private final PersonalizacaoService service;

    public PersonalizacaoController(PersonalizacaoService service) {
        this.service = service;
    }

    @GetMapping("/{id}")
    public PersonalizacaoService.Personalizacao consultar(@AuthenticationPrincipal AuthService.Perfil perfil, @PathVariable Long id) {
        return service.consultar(perfil.id(), id);
    }

    @PutMapping("/favoritas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void adicionar(@AuthenticationPrincipal AuthService.Perfil perfil, @PathVariable Long id) {
        service.favorita(perfil.id(), id, true);
    }

    @DeleteMapping("/favoritas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remover(@AuthenticationPrincipal AuthService.Perfil perfil, @PathVariable Long id) {
        service.favorita(perfil.id(), id, false);
    }
}
