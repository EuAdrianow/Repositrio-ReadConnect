package com.readconnect.backend;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.beans.factory.annotation.Autowired;
import com.readconnect.backend.repository.CategoriaRepository;
import static org.junit.jupiter.api.Assertions.assertTrue;
@SpringBootTest
class FundacaoPersistenceTests {
    @Autowired CategoriaRepository categorias;
    @Test void categoriasMigradas() {
        assertTrue(categorias.count()>=19);
    }
}
