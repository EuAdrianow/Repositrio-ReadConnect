package com.readconnect.backend.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
import java.util.List;

public final class AnaliseDto {
    private AnaliseDto() {}

    public record DadosAnalise(
        @NotNull @Positive Long obraId,
        @NotBlank @Size(min = 5, max = 120) String titulo,
        @NotBlank @Size(min = 50, max = 20000) String conteudo,
        @NotNull @Min(1) @Max(5) Integer nota
    ) {}

    public record DadosComentario(@NotBlank @Size(max = 1000) String conteudo) {}

    public record Analise(
        Long id, Long usuarioId, Long obraId, String titulo, String conteudo,
        int nota, long quantidadeCurtidas, long quantidadeComentarios,
        LocalDateTime dataPublicacao, LocalDateTime dataAtualizacao,
        boolean curtidaPorMim, List<String> imagens
    ) {}

    public record Comentario(
        Long id, Long analiseId, Long usuarioId, String conteudo,
        LocalDateTime dataPublicacao
    ) {}
}
