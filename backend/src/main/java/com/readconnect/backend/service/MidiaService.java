package com.readconnect.backend.service;

import jakarta.annotation.PreDestroy;
import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.*;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.*;

@Service
public class MidiaService {
    private static final String URL = "/api/midia/publica/";
    private static final String PUBLICADOS = "readconnect/publicados/";
    private static final String TEMPORARIOS = "readconnect/temporarios/";
    private static final List<String> TIPOS = List.of("image/jpeg", "image/png", "image/webp");
    private final JdbcTemplate db;
    private final ModeracaoService moderacao;
    private final boolean habilitado;
    private final String bucket;
    private final S3Client s3;
    private final S3Presigner presigner;
    private final System.Logger logger = System.getLogger(MidiaService.class.getName());

    public enum Tipo { FOTO, BANNER, CAPA, ANEXO }
    public record Autorizacao(String id, String url, Map<String, List<String>> headers) {}
    public record Resultado(String url) {}
    private record Pendente(Tipo tipo, Long alvo, String contentType, long bytes) {}

    public MidiaService(JdbcTemplate db, ModeracaoService moderacao,
                        @Value("${readconnect.s3.enabled:false}") boolean habilitado,
                        @Value("${readconnect.s3.bucket:}") String bucket,
                        @Value("${readconnect.s3.region:us-east-1}") String regiao) {
        this.db = db;
        this.moderacao = moderacao;
        this.habilitado = habilitado;
        this.bucket = bucket;
        if (habilitado && bucket.isBlank()) throw new IllegalStateException("S3_BUCKET é obrigatório.");
        this.s3 = habilitado ? S3Client.builder().region(Region.of(regiao)).build() : null;
        this.presigner = habilitado ? S3Presigner.builder().region(Region.of(regiao)).build() : null;
    }

    public boolean habilitado() { return habilitado; }

    private ResponseStatusException erro(HttpStatus status, String texto) {
        return new ResponseStatusException(status, texto);
    }

    private void exigirS3() {
        if (!habilitado) throw erro(HttpStatus.SERVICE_UNAVAILABLE, "Armazenamento de imagens não configurado.");
    }

    private void autorizar(Long usuario, Tipo tipo, Long alvo) {
        String cargo = db.queryForList("SELECT tipo FROM usuarios WHERE id = ? FOR UPDATE", String.class, usuario)
            .stream().findFirst().orElseThrow(() -> erro(HttpStatus.UNAUTHORIZED, "Conta inexistente."));
        if ("DEMO".equals(cargo)) throw erro(HttpStatus.FORBIDDEN, "Acesso negado.");
        moderacao.verificarAcesso(usuario);
        switch (tipo) {
            case FOTO, BANNER -> {
                if (!usuario.equals(alvo)) throw erro(HttpStatus.FORBIDDEN, "Acesso negado.");
            }
            case CAPA -> {
                if (!List.of("ADMIN", "SUPER_ADMIN").contains(cargo)) throw erro(HttpStatus.FORBIDDEN, "Acesso negado.");
                if (db.queryForList("SELECT id FROM obras WHERE id = ? FOR UPDATE", Long.class, alvo).isEmpty())
                    throw erro(HttpStatus.NOT_FOUND, "Obra inexistente.");
            }
            case ANEXO -> {
                moderacao.verificarRestricao(usuario, "ANALISES");
                Long autor = db.queryForList("SELECT usuario_id FROM analises WHERE id = ? FOR UPDATE", Long.class, alvo)
                    .stream().findFirst().orElseThrow(() -> erro(HttpStatus.NOT_FOUND, "Análise inexistente."));
                if (!usuario.equals(autor)) throw erro(HttpStatus.FORBIDDEN, "Somente o autor pode alterar imagens.");
            }
        }
    }

    private long limite(Tipo tipo) { return (tipo == Tipo.FOTO ? 1L : 5L) * 1024 * 1024; }
    private String temporario(Long usuario, String id) { return TEMPORARIOS + usuario + "/" + id; }
    private boolean uuid(String id) {
        return id != null && id.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
    }

    @Transactional
    public Autorizacao iniciar(Long usuario, Tipo tipo, Long alvo, String contentType, long bytes) {
        exigirS3();
        autorizar(usuario, tipo, alvo);
        if (!TIPOS.contains(contentType) || bytes < 1 || bytes > limite(tipo))
            throw erro(HttpStatus.BAD_REQUEST, "Use JPG, PNG ou WEBP dentro do limite de tamanho.");
        if (tipo == Tipo.ANEXO && db.queryForObject("SELECT COUNT(*) FROM anexos WHERE analise_id = ?", Long.class, alvo) >= 3)
            throw erro(HttpStatus.BAD_REQUEST, "Limite de três imagens por análise.");
        if (db.queryForObject("SELECT COUNT(*) FROM uploads_midia WHERE usuario_id = ? AND expira_em > UTC_TIMESTAMP(6)", Long.class, usuario) >= 20)
            throw erro(HttpStatus.TOO_MANY_REQUESTS, "Há muitos envios pendentes. Aguarde alguns minutos.");
        String id = UUID.randomUUID().toString();
        db.update("INSERT INTO uploads_midia (id, usuario_id, tipo, alvo_id, content_type, bytes, expira_em) VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6) + INTERVAL 10 MINUTE)",
            id, usuario, tipo.name(), alvo, contentType, bytes);
        PutObjectRequest objeto = PutObjectRequest.builder().bucket(bucket).key(temporario(usuario, id))
            .contentType(contentType).contentLength(bytes).build();
        var assinado = presigner.presignPutObject(PutObjectPresignRequest.builder()
            .signatureDuration(Duration.ofMinutes(5)).putObjectRequest(objeto).build());
        return new Autorizacao(id, assinado.url().toString(), assinado.signedHeaders());
    }

    @Transactional
    public Resultado confirmar(Long usuario, String id) {
        exigirS3();
        if (!uuid(id)) throw erro(HttpStatus.BAD_REQUEST, "Identificador inválido.");
        db.queryForList("SELECT id FROM usuarios WHERE id = ? FOR UPDATE", Long.class, usuario);
        Pendente pendente = db.query("""
            SELECT tipo, alvo_id, content_type, bytes FROM uploads_midia
            WHERE id = ? AND usuario_id = ? AND expira_em > UTC_TIMESTAMP(6) FOR UPDATE
            """, (rs, n) -> new Pendente(Tipo.valueOf(rs.getString(1)), rs.getLong(2), rs.getString(3), rs.getLong(4)), id, usuario)
            .stream().findFirst().orElseThrow(() -> erro(HttpStatus.NOT_FOUND, "Envio inexistente ou expirado."));
        autorizar(usuario, pendente.tipo(), pendente.alvo());
        int ordem = 0;
        if (pendente.tipo() == Tipo.ANEXO) {
            List<Integer> usadas = db.queryForList("SELECT ordem FROM anexos WHERE analise_id = ?", Integer.class, pendente.alvo());
            for (int i = 1; i <= 3; i++) if (!usadas.contains(i)) { ordem = i; break; }
            if (ordem == 0) throw erro(HttpStatus.BAD_REQUEST, "Limite de três imagens por análise.");
        }
        String origem = temporario(usuario, id);
        String chave = PUBLICADOS + id;
        try {
            HeadObjectResponse head = s3.headObject(b -> b.bucket(bucket).key(origem));
            if (head.contentLength() != pendente.bytes() || !pendente.contentType().equals(head.contentType()))
                throw erro(HttpStatus.BAD_REQUEST, "Tamanho ou formato diferente do autorizado.");
            byte[] inicio = s3.getObjectAsBytes(b -> b.bucket(bucket).key(origem).range("bytes=0-15").ifMatch(head.eTag())).asByteArray();
            if (!formato(inicio, pendente.contentType())) throw erro(HttpStatus.BAD_REQUEST, "Arquivo não é uma imagem válida do tipo declarado.");
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) apagarSilenciosamente(chave);
                }
            });
            s3.copyObject(b -> b.sourceBucket(bucket).sourceKey(origem).copySourceIfMatch(head.eTag())
                .destinationBucket(bucket).destinationKey(chave).metadataDirective(MetadataDirective.REPLACE)
                .contentType(pendente.contentType()).cacheControl("private, max-age=300"));
        } catch (S3Exception ex) {
            logger.log(System.Logger.Level.WARNING, "Falha ao confirmar imagem no S3: " + ex.statusCode());
            throw erro(HttpStatus.BAD_GATEWAY, "Não foi possível confirmar a imagem no armazenamento.");
        }
        String url = URL + id;
        if (pendente.tipo() == Tipo.ANEXO) {
            db.update("INSERT INTO anexos (analise_id, objeto_s3, ordem) VALUES (?, ?, ?)", pendente.alvo(), chave, ordem);
        } else {
            String tabela = pendente.tipo() == Tipo.CAPA ? "obras" : "usuarios";
            String coluna = switch (pendente.tipo()) { case FOTO -> "foto_url"; case BANNER -> "banner_url"; case CAPA -> "capa_url"; default -> throw new IllegalStateException(); };
            enfileirarUrl(db, db.queryForObject("SELECT " + coluna + " FROM " + tabela + " WHERE id = ?", String.class, pendente.alvo()));
            db.update("UPDATE " + tabela + " SET " + coluna + " = ? WHERE id = ?", url, pendente.alvo());
        }
        db.update("DELETE FROM uploads_midia WHERE id = ?", id);
        apagarSilenciosamente(origem);
        return new Resultado(url);
    }

    private boolean formato(byte[] b, String mime) {
        if (b.length < 12) return false;
        return switch (mime) {
            case "image/jpeg" -> (b[0] & 255) == 255 && (b[1] & 255) == 216 && (b[2] & 255) == 255;
            case "image/png" -> (b[0] & 255) == 137 && b[1] == 80 && b[2] == 78 && b[3] == 71 && b[4] == 13 && b[5] == 10 && b[6] == 26 && b[7] == 10;
            case "image/webp" -> b[0] == 82 && b[1] == 73 && b[2] == 70 && b[3] == 70 && b[8] == 87 && b[9] == 69 && b[10] == 66 && b[11] == 80;
            default -> false;
        };
    }

    @Transactional
    public void remover(Long usuario, Tipo tipo, Long alvo, String id) {
        autorizar(usuario, tipo, alvo);
        if (tipo == Tipo.ANEXO) {
            if (!uuid(id)) throw erro(HttpStatus.BAD_REQUEST, "Identificador inválido.");
            String chave = PUBLICADOS + id;
            if (db.update("DELETE FROM anexos WHERE analise_id = ? AND objeto_s3 = ?", alvo, chave) > 0) enfileirar(db, chave);
            return;
        }
        String tabela = tipo == Tipo.CAPA ? "obras" : "usuarios";
        String coluna = switch (tipo) { case FOTO -> "foto_url"; case BANNER -> "banner_url"; case CAPA -> "capa_url"; default -> throw new IllegalStateException(); };
        enfileirarUrl(db, db.queryForObject("SELECT " + coluna + " FROM " + tabela + " WHERE id = ?", String.class, alvo));
        db.update("UPDATE " + tabela + " SET " + coluna + " = '' WHERE id = ?", alvo);
    }

    public static void enfileirarUrl(JdbcTemplate db, String url) {
        if (url != null && url.startsWith(URL)) enfileirar(db, PUBLICADOS + url.substring(URL.length()));
    }

    private static void enfileirar(JdbcTemplate db, String chave) {
        db.update("INSERT INTO arquivos_pendentes_exclusao (objeto_s3) VALUES (?) ON DUPLICATE KEY UPDATE objeto_s3 = arquivos_pendentes_exclusao.objeto_s3", chave);
    }

    @Transactional(readOnly = true)
    public URI publica(String id) {
        exigirS3();
        if (!uuid(id)) throw erro(HttpStatus.NOT_FOUND, "Imagem inexistente.");
        String url = URL + id;
        String chave = PUBLICADOS + id;
        Long existe = db.queryForObject("""
            SELECT (SELECT COUNT(*) FROM usuarios WHERE foto_url = ? OR banner_url = ?)
                 + (SELECT COUNT(*) FROM obras WHERE capa_url = ?)
                 + (SELECT COUNT(*) FROM anexos WHERE objeto_s3 = ?)
            """, Long.class, url, url, url, chave);
        if (existe == null || existe == 0) throw erro(HttpStatus.NOT_FOUND, "Imagem inexistente.");
        return URI.create(presigner.presignGetObject(GetObjectPresignRequest.builder().signatureDuration(Duration.ofMinutes(5))
            .getObjectRequest(GetObjectRequest.builder().bucket(bucket).key(chave).build()).build()).url().toString());
    }

    private void apagarSilenciosamente(String chave) {
        try { s3.deleteObject(b -> b.bucket(bucket).key(chave)); }
        catch (RuntimeException ex) { logger.log(System.Logger.Level.WARNING, "Falha ao limpar objeto; verificar auditoria S3."); }
    }

    @Scheduled(fixedDelay = 60000)
    public void limpar() {
        db.update("DELETE FROM uploads_midia WHERE expira_em < UTC_TIMESTAMP(6)");
        if (!habilitado) return;
        for (String chave : db.queryForList("SELECT objeto_s3 FROM arquivos_pendentes_exclusao WHERE objeto_s3 LIKE 'readconnect/publicados/%' ORDER BY id LIMIT 50", String.class)) {
            try {
                s3.deleteObject(b -> b.bucket(bucket).key(chave));
                db.update("DELETE FROM arquivos_pendentes_exclusao WHERE objeto_s3 = ?", chave);
            } catch (RuntimeException ex) { logger.log(System.Logger.Level.WARNING, "Falha ao processar fila de exclusão S3."); }
        }
    }

    @PreDestroy
    public void fechar() {
        if (presigner != null) presigner.close();
        if (s3 != null) s3.close();
    }
}
