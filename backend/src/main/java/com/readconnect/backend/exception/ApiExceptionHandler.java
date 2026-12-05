package com.readconnect.backend.exception;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import org.springframework.dao.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import java.util.Map;
@RestControllerAdvice public class ApiExceptionHandler {
    @ExceptionHandler(ResponseStatusException.class) public ResponseEntity<Map<String,String>> status(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("erro",e.getReason()==null?"Solicitação inválida":e.getReason()));
    }
    @ExceptionHandler(MethodArgumentNotValidException.class) public ResponseEntity<Map<String,String>> valid(MethodArgumentNotValidException e) {
        return ResponseEntity.badRequest().body(Map.of("erro","Dados inválidos"));
    }
    @ExceptionHandler(DataIntegrityViolationException.class) public ResponseEntity<Map<String,String>> conflito(DataIntegrityViolationException e) {
        return ResponseEntity.status(409).body(Map.of("erro","Dados indisponíveis ou conflitantes"));
    }
    @ExceptionHandler(DataAccessException.class) public ResponseEntity<Map<String,String>> banco(DataAccessException e) {
        return ResponseEntity.status(503).body(Map.of("erro","Banco de dados indisponível"));
    }
}
