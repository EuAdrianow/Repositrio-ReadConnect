package com.readconnect.backend.repository;
import com.readconnect.backend.entity.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface UsuarioRepository extends JpaRepository<Usuario,Long> {
    Optional<Usuario> findByEmailIgnoreCase(String email);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select u from Usuario u where lower(u.email)=lower(:email)")
    Optional<Usuario> buscarParaLogin(@org.springframework.data.repository.query.Param("email") String email);
    boolean existsByNicknameIgnoreCase(String nickname);
}
