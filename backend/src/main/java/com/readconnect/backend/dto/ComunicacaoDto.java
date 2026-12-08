package com.readconnect.backend.dto;

import jakarta.validation.constraints.*;
import java.util.Map;

public final class ComunicacaoDto {
    private ComunicacaoDto() {}

    public record Mensagem(@NotNull Long destino, @NotBlank @Size(max = 1000) String texto) {}

    public record Registro(
        @NotBlank @Size(max = 80) String tipo,
        @NotBlank @Size(max = 120) String titulo,
        @NotBlank @Size(max = 3000) String descricao,
        Map<String, String> obra
    ) {}

    public record Resposta(@Size(max = 2000) String texto, @Size(max = 30) String status) {}
}
