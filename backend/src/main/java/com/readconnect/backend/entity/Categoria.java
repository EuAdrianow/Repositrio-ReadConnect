package com.readconnect.backend.entity;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import com.readconnect.backend.enums.*;
@Entity @Table(name="categorias")
public class Categoria {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    protected Categoria() {
    }
    public Long getId() {
        return id;
    }
    @Column(nullable=false, length=100)
    private String nome;
    public String getNome() {
        return nome;
    }
}
