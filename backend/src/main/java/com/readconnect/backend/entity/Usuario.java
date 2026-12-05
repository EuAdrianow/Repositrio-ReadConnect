package com.readconnect.backend.entity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import com.readconnect.backend.enums.*;
@Entity @Table(name="usuarios")
public class Usuario {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    protected Usuario() {
    }
    public Usuario(String nome,String nickname,String email,String senhaHash,TipoUsuario tipo) {
        this.nome=nome;
        this.nickname=nickname;
        this.email=email;
        this.senhaHash=senhaHash;
        this.tipo=tipo;
        this.fotoUrl="";
        this.biografia="";
        this.dataCadastro=LocalDateTime.now(java.time.Clock.systemUTC());
    }
    public Long getId() {
        return id;
    }
    @Column(nullable=false,length=100)
    private String nome;
    public String getNome() {
        return nome;
    }
    @Column(nullable=false,length=30)
    private String nickname;
    public String getNickname() {
        return nickname;
    }
    @Column(nullable=false,length=254)
    private String email;
    public String getEmail() {
        return email;
    }
    @Column(name="senha_hash",nullable=false,length=255)
    private String senhaHash;
    public String getSenhaHash() {
        return senhaHash;
    }
    @Column(name="foto_url",nullable=false,length=2048)
    private String fotoUrl;
    public String getFotoUrl() {
        return fotoUrl;
    }
    @Column(nullable=false,length=500)
    private String biografia;
    public String getBiografia() {
        return biografia;
    }
    @Column(name="data_cadastro",nullable=false)
    private LocalDateTime dataCadastro;
    public LocalDateTime getDataCadastro() {
        return dataCadastro;
    }
    @Enumerated(EnumType.STRING) @Column(nullable=false,length=20)
    private TipoUsuario tipo;
    public TipoUsuario getTipo() {
        return tipo;
    }
}
