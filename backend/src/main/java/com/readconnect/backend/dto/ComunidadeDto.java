package com.readconnect.backend.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;

public final class ComunidadeDto {
    private ComunidadeDto() {
    }

    public enum PermissaoMensagens {
        TODOS, SEGUIDOS, NINGUEM
    }

    public record Privacidade(@NotNull PermissaoMensagens permissaoMensagens) {
    }

    public record Leitor(
        Long id, String nome, String nickname, String fotoUrl, String biografia,
        LocalDateTime dataCadastro, String tipo, long seguidores, long seguindo,
        boolean segue, boolean seguidoPor
    ) {
    }

    public record Permissao(boolean podeEnviarMensagem) {
    }
}
