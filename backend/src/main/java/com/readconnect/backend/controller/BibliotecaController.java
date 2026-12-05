package com.readconnect.backend.controller;

import com.readconnect.backend.dto.BibliotecaDto.*;
import com.readconnect.backend.enums.TipoObra;
import com.readconnect.backend.service.AuthService;
import com.readconnect.backend.service.BibliotecaService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/biblioteca")
public class BibliotecaController {
    private final BibliotecaService service;

    public BibliotecaController(BibliotecaService service) {
        this.service = service;
    }

    @GetMapping("/obras")
    public List<Obra> listar(
        @RequestParam(defaultValue = "") String busca,
        @RequestParam(required = false) TipoObra tipo,
        @RequestParam(required = false) Long categoriaId,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho
    ) {
        return service.listar(busca, tipo, categoriaId, pagina, tamanho);
    }

    @GetMapping("/obras/{id}")
    public Obra buscar(@PathVariable Long id) {
        return service.buscar(id);
    }

    @PostMapping("/obras")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public Obra criar(@AuthenticationPrincipal AuthService.Perfil ator, @Valid @RequestBody DadosObra dados) {
        return service.criar(ator.id(), dados);
    }

    @PutMapping("/obras/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public Obra editar(@AuthenticationPrincipal AuthService.Perfil ator, @PathVariable Long id, @Valid @RequestBody DadosObra dados) {
        return service.editar(ator.id(), id, dados);
    }

    @DeleteMapping("/obras/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public void excluir(@AuthenticationPrincipal AuthService.Perfil ator, @PathVariable Long id) {
        service.excluir(ator.id(), id);
    }

    @GetMapping("/tipos")
    public TipoObra[] tipos() {
        return TipoObra.values();
    }

    @GetMapping("/categorias")
    public List<Categoria> categorias() {
        return service.categorias();
    }

    @PostMapping("/categorias")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public Categoria criarCategoria(@AuthenticationPrincipal AuthService.Perfil ator, @Valid @RequestBody DadosCategoria dados) {
        return service.criarCategoria(ator.id(), dados);
    }

    @PutMapping("/categorias/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public Categoria editarCategoria(@AuthenticationPrincipal AuthService.Perfil ator, @PathVariable Long id, @Valid @RequestBody DadosCategoria dados) {
        return service.editarCategoria(ator.id(), id, dados);
    }

    @DeleteMapping("/categorias/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public void excluirCategoria(@AuthenticationPrincipal AuthService.Perfil ator, @PathVariable Long id) {
        service.excluirCategoria(ator.id(), id);
    }
}
