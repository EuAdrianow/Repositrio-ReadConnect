package com.readconnect.backend.controller;

import com.readconnect.backend.dto.AnaliseDto.*;
import com.readconnect.backend.service.AnaliseService;
import com.readconnect.backend.service.AuthService.Perfil;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/analises")
public class AnaliseController {
    private final AnaliseService service;

    public AnaliseController(AnaliseService service) {
        this.service = service;
    }

    @GetMapping
    public List<Analise> listar(
        @AuthenticationPrincipal Perfil ator,
        @RequestParam(required = false) Long obraId,
        @RequestParam(required = false) Long usuarioId,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho
    ) {
        return service.listar(ator.id(), obraId, usuarioId, pagina, tamanho);
    }

    @GetMapping("/{id}")
    public Analise buscar(@AuthenticationPrincipal Perfil ator, @PathVariable Long id) {
        return service.buscar(ator.id(), id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Analise criar(@AuthenticationPrincipal Perfil ator, @Valid @RequestBody DadosAnalise dados) {
        return service.criar(ator.id(), dados);
    }

    @PutMapping("/{id}")
    public Analise editar(@AuthenticationPrincipal Perfil ator, @PathVariable Long id, @Valid @RequestBody DadosAnalise dados) {
        return service.editar(ator.id(), id, dados);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@AuthenticationPrincipal Perfil ator, @PathVariable Long id) {
        service.excluir(ator.id(), id);
    }

    @GetMapping("/{id}/comentarios")
    public List<Comentario> comentarios(
        @AuthenticationPrincipal Perfil ator, @PathVariable Long id,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho
    ) {
        return service.comentarios(ator.id(), id, pagina, tamanho);
    }

    @PostMapping("/{id}/comentarios")
    @ResponseStatus(HttpStatus.CREATED)
    public Comentario comentar(@AuthenticationPrincipal Perfil ator, @PathVariable Long id, @Valid @RequestBody DadosComentario dados) {
        return service.comentar(ator.id(), id, dados);
    }

    @DeleteMapping("/{id}/comentarios/{comentarioId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluirComentario(@AuthenticationPrincipal Perfil ator, @PathVariable Long id, @PathVariable Long comentarioId) {
        service.excluirComentario(ator.id(), id, comentarioId);
    }

    @PutMapping("/{id}/curtida")
    public Analise curtir(@AuthenticationPrincipal Perfil ator, @PathVariable Long id) {
        return service.curtir(ator.id(), id, true);
    }

    @DeleteMapping("/{id}/curtida")
    public Analise descurtir(@AuthenticationPrincipal Perfil ator, @PathVariable Long id) {
        return service.curtir(ator.id(), id, false);
    }
}
