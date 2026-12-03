package com.readconnect.backend.repository;
import com.readconnect.backend.entity.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface UsuarioRepository extends JpaRepository<Usuario,Long>{
 Optional<Usuario> findByEmailIgnoreCase(String email);
 boolean existsByNicknameIgnoreCase(String nickname);
}