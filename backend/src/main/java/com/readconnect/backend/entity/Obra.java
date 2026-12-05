package com.readconnect.backend.entity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import com.readconnect.backend.enums.*;
@Entity @Table(name="obras")
public class Obra {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    protected Obra() {
    }
    public Long getId() {
        return id;
    }
    @Column(nullable=false,length=200)
    private String titulo;
    public String getTitulo() {
        return titulo;
    }
    @Column(nullable=false,length=150)
    private String autor;
    public String getAutor() {
        return autor;
    }
    @Enumerated(EnumType.STRING) @Column(nullable=false,length=30)
    private TipoObra tipo;
    public TipoObra getTipo() {
        return tipo;
    }
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="categoria_id")
    private Categoria categoria;
    public Categoria getCategoria() {
        return categoria;
    }
    @Column(nullable=false,columnDefinition="TEXT")
    private String descricao;
    public String getDescricao() {
        return descricao;
    }
    @Column(name="capa_url",nullable=false,length=2048)
    private String capaUrl;
    public String getCapaUrl() {
        return capaUrl;
    }
    @Column(name="data_cadastro",nullable=false)
    private LocalDateTime dataCadastro;
    public LocalDateTime getDataCadastro() {
        return dataCadastro;
    }
}
