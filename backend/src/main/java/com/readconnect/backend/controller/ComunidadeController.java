package com.readconnect.backend.controller;

import com.readconnect.backend.dto.ComunidadeDto.Leitor;
import com.readconnect.backend.dto.ComunidadeDto.Permissao;
import com.readconnect.backend.dto.ComunidadeDto.Privacidade;
import com.readconnect.backend.service.AuthService.Perfil;
import com.readconnect.backend.service.ComunidadeService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/comunidade")
public class ComunidadeController {
    private final ComunidadeService service;

    public ComunidadeController(ComunidadeService service) {
        this.service = service;
    }

    @GetMapping("/leitores")
    public List<Leitor> listar(@AuthenticationPrincipal Perfil ator,
        @RequestParam(defaultValue = "") String busca,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho) {
        return service.listar(ator.id(), busca, pagina, tamanho);
    }

    @GetMapping("/leitores/{id}")
    public Leitor perfil(@AuthenticationPrincipal Perfil ator, @PathVariable Long id) {
        return service.perfil(ator.id(), id);
    }

    @GetMapping("/leitores/{id}/seguidores")
    public List<Leitor> seguidores(@AuthenticationPrincipal Perfil ator, @PathVariable Long id,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho) {
        return service.vinculos(ator.id(), id, true, pagina, tamanho);
    }

    @GetMapping("/leitores/{id}/seguindo")
    public List<Leitor> seguindo(@AuthenticationPrincipal Perfil ator, @PathVariable Long id,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho) {
        return service.vinculos(ator.id(), id, false, pagina, tamanho);
    }

    @PutMapping("/leitores/{id}/seguir")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void seguir(@AuthenticationPrincipal Perfil ator, @PathVariable Long id) {
        service.seguir(ator.id(), id, true);
    }

    @DeleteMapping("/leitores/{id}/seguir")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deixarDeSeguir(@AuthenticationPrincipal Perfil ator, @PathVariable Long id) {
        service.seguir(ator.id(), id, false);
    }

    @PutMapping("/leitores/{id}/bloqueio")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void bloquear(@AuthenticationPrincipal Perfil ator, @PathVariable Long id) {
        service.bloquear(ator.id(), id, true);
    }

    @DeleteMapping("/leitores/{id}/bloqueio")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desbloquear(@AuthenticationPrincipal Perfil ator, @PathVariable Long id) {
        service.bloquear(ator.id(), id, false);
    }

    @GetMapping("/bloqueados")
    public List<Leitor> bloqueados(@AuthenticationPrincipal Perfil ator,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho) {
        return service.bloqueados(ator.id(), pagina, tamanho);
    }

    @GetMapping("/privacidade")
    public Privacidade privacidade(@AuthenticationPrincipal Perfil ator) {
        return service.privacidade(ator.id());
    }

    @PutMapping("/privacidade")
    public Privacidade salvarPrivacidade(@AuthenticationPrincipal Perfil ator,
        @Valid @RequestBody Privacidade dados) {
        return service.salvarPrivacidade(ator.id(), dados);
    }

    @GetMapping("/leitores/{id}/permissao-mensagem")
    public Permissao permissaoMensagem(@AuthenticationPrincipal Perfil ator, @PathVariable Long id) {
        return new Permissao(service.podeEnviarMensagem(ator.id(), id));
    }
}
