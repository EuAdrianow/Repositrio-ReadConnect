package com.readconnect.backend.controller;

import com.readconnect.backend.dto.ComunicacaoDto.*;
import com.readconnect.backend.service.AuthService.Perfil;
import com.readconnect.backend.service.ComunicacaoService;
import jakarta.validation.Valid;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/comunicacao")
public class ComunicacaoController {
    private final ComunicacaoService service;

    public ComunicacaoController(ComunicacaoService service) {
        this.service = service;
    }

    @PostMapping("/mensagens")
    public Map<String, Object> enviar(@AuthenticationPrincipal Perfil ator,
        @Valid @RequestBody Mensagem dados) {
        return service.enviar(ator.id(), dados);
    }

    @GetMapping("/mensagens/{id}")
    public List<Map<String, Object>> mensagens(@AuthenticationPrincipal Perfil ator,
        @PathVariable Long id,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho) {
        return service.mensagens(ator.id(), id, pagina, tamanho);
    }

    @GetMapping("/conversas")
    public List<Map<String, Object>> conversas(@AuthenticationPrincipal Perfil ator,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho) {
        return service.conversas(ator.id(), pagina, tamanho);
    }

    @PutMapping("/mensagens/{id}/lidas")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void lerMensagens(@AuthenticationPrincipal Perfil ator,
        @PathVariable Long id) {
        service.lerMensagens(ator.id(), id);
    }

    @GetMapping("/mensagens/nao-lidas")
    public Map<String, Long> naoLidas(@AuthenticationPrincipal Perfil ator) {
        return Map.of("quantidade", service.naoLidas(ator.id()));
    }

    @GetMapping("/notificacoes")
    public List<Map<String, Object>> notificacoes(@AuthenticationPrincipal Perfil ator,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho) {
        return service.notificacoes(ator.id(), pagina, tamanho);
    }

    @GetMapping("/notificacoes/nao-lidas")
    public Map<String, Long> notificacoesNaoLidas(@AuthenticationPrincipal Perfil ator) {
        return Map.of("quantidade", service.notificacoesNaoLidas(ator.id()));
    }

    @PutMapping("/notificacoes/{id}/lida")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void lerNotificacao(@AuthenticationPrincipal Perfil ator,
        @PathVariable String id) {
        service.atualizarNotificacao(ator.id(), id, false);
    }

    @DeleteMapping("/notificacoes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluirTodas(@AuthenticationPrincipal Perfil ator) {
        service.excluirTodas(ator.id());
    }

    @DeleteMapping("/notificacoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluirNotificacao(@AuthenticationPrincipal Perfil ator,
        @PathVariable String id) {
        service.atualizarNotificacao(ator.id(), id, true);
    }

    @PutMapping("/notificacoes/lidas")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void lerTodas(@AuthenticationPrincipal Perfil ator) {
        service.lerTodas(ator.id());
    }

    @PostMapping("/sugestoes")
    public Map<String, Object> criarsugestoes(@AuthenticationPrincipal Perfil ator,
        @Valid @RequestBody Registro dados) {
        return service.criar(ator.id(), true, dados);
    }

    @GetMapping("/sugestoes")
    public List<Map<String, Object>> listarsugestoes(@AuthenticationPrincipal Perfil ator,
        @RequestParam(defaultValue = "false") boolean todos,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho) {
        return service.listar(ator.id(), true, todos, pagina, tamanho);
    }

    @GetMapping("/sugestoes/{id}/respostas")
    public List<Map<String, Object>> respostassugestoes(@AuthenticationPrincipal Perfil ator,
        @PathVariable String id) {
        return service.respostas(ator.id(), true, id);
    }

    @PostMapping("/sugestoes/{id}/respostas")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void respondersugestoes(@AuthenticationPrincipal Perfil ator,
        @PathVariable String id, @Valid @RequestBody Resposta dados) {
        service.responder(ator.id(), true, id, dados);
    }

    @PostMapping("/chamados")
    public Map<String, Object> criarchamados(@AuthenticationPrincipal Perfil ator,
        @Valid @RequestBody Registro dados) {
        return service.criar(ator.id(), false, dados);
    }

    @GetMapping("/chamados")
    public List<Map<String, Object>> listarchamados(@AuthenticationPrincipal Perfil ator,
        @RequestParam(defaultValue = "false") boolean todos,
        @RequestParam(defaultValue = "0") int pagina,
        @RequestParam(defaultValue = "50") int tamanho) {
        return service.listar(ator.id(), false, todos, pagina, tamanho);
    }

    @GetMapping("/chamados/{id}/respostas")
    public List<Map<String, Object>> respostaschamados(@AuthenticationPrincipal Perfil ator,
        @PathVariable String id) {
        return service.respostas(ator.id(), false, id);
    }

    @PostMapping("/chamados/{id}/respostas")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void responderchamados(@AuthenticationPrincipal Perfil ator,
        @PathVariable String id, @Valid @RequestBody Resposta dados) {
        service.responder(ator.id(), false, id, dados);
    }

    @DeleteMapping("/sugestoes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluirSugestao(@AuthenticationPrincipal Perfil ator,
        @PathVariable String id) {
        service.excluirSugestao(ator.id(), id);
    }
}
