package com.readconnect.backend.controller;
import org.springframework.web.bind.annotation.*;
import com.readconnect.backend.repository.CategoriaRepository;
import com.readconnect.backend.dto.StatusResponse;
@RestController
@RequestMapping("/api")
public class StatusController {
    private final CategoriaRepository categorias;
    public StatusController(CategoriaRepository categorias) {
        this.categorias=categorias;
    }
    @GetMapping("/status") public StatusResponse status() {
        return new StatusResponse("ReadConnect","UP",categorias.count());
    }
}
