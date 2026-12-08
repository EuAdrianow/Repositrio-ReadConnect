package com.readconnect.backend.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/estatisticas")
public class EstatisticasController {
    private final String url;
    private final String segredo;
    private final RestClient cliente;

    public record Dados(@NotNull @Size(max = 20000) String texto) {}
    public record Resultado(int palavras, int caracteres, int minutosLeitura) {}

    public EstatisticasController(@Value("${readconnect.lambda.url:}") String url,
                                  @Value("${readconnect.lambda.secret:}") String segredo) {
        this.url = url;
        this.segredo = segredo;
        if (!url.isBlank() && (!url.startsWith("https://") || segredo.length() < 32)) {
            throw new IllegalStateException("Configure uma URL HTTPS e um segredo Lambda de pelo menos 32 caracteres.");
        }
        var fabrica = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build());
        fabrica.setReadTimeout(Duration.ofSeconds(8));
        this.cliente = RestClient.builder().requestFactory(fabrica).build();
    }

    @GetMapping("/disponibilidade")
    public Map<String, Boolean> disponibilidade() {
        return Map.of("habilitado", !url.isBlank());
    }

    @PostMapping
    public Resultado calcular(@Valid @RequestBody Dados dados) {
        if (url.isBlank()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Lambda não configurada.");
        try {
            Resultado resultado = cliente.post().uri(url).header("X-ReadConnect-Key", segredo)
                .body(Map.of("texto", dados.texto())).retrieve().body(Resultado.class);
            if (resultado == null) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Resposta vazia da Lambda.");
            return resultado;
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Não foi possível consultar a Lambda.");
        }
    }
}
