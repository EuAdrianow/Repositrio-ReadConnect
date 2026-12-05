package com.readconnect.backend.dto;

import com.readconnect.backend.enums.TipoObra;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;

public final class BibliotecaDto {
    private BibliotecaDto() {}

    public record Categoria(Long id, String nome) {}

    public record DadosCategoria(@NotBlank @Size(max = 100) String nome) {}

    public record DadosObra(
        @NotBlank @Size(max = 200) String titulo,
        @NotBlank @Size(max = 150) String autor,
        @NotNull TipoObra tipo,
        @NotNull @Positive Long categoriaId,
        @NotBlank @Size(max = 10000) String descricao
    ) {}

    public record Obra(
        Long id, String titulo, String autor, TipoObra tipo,
        Long categoriaId, String categoria, String descricao, String capaUrl,
        double avaliacao, long quantidadeAnalises, LocalDateTime dataCadastro
    ) {}
}
